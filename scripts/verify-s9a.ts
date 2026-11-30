import bcrypt from "bcryptjs";
import { pool } from "../src/config/db";
import { encryptNationalId, hashNationalId } from "../src/lib/crypto";

const BASE = "http://localhost:4000/api";
const stamp = String(Date.now()).slice(-7);
const checks: Record<string, boolean> = {};

async function call(
  method: string,
  path: string,
  body?: unknown,
  cookie?: string,
) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers
    .getSetCookie()
    .find((c) => c.startsWith("session="));
  const data: any = await res.json().catch(() => null);
  return {
    status: res.status,
    data,
    cookie: setCookie ? setCookie.split(";")[0] : undefined,
  };
}

async function main() {
  // Admin approves the test student
  const admin = (
    await call("POST", "/auth/login", {
      regNumber: "ADMIN001",
      password: "AdminPass123",
    })
  ).cookie;

  const studentReg = `RDM${stamp}`;
  await call("POST", "/auth/signup", {
    nationalId: `3${stamp}`,
    regNumber: studentReg,
    fullName: "Redeem Test",
    phone: "0712345678",
    email: `rdm${stamp}@test.ac.ke`,
    password: "Password123",
  });
  const pending = await call(
    "GET",
    "/admin/signups?status=pending&limit=100",
    undefined,
    admin,
  );
  const sItem = pending.data?.items?.find(
    (i: any) => i.regNumber === studentReg,
  );
  await call("POST", `/admin/signups/${sItem?.id}/approve`, undefined, admin);

  // Staff account, created directly so the verify does not depend on another script
  const staffReg = `STF${stamp}`;
  const staffNationalId = `2${stamp}`;
  await pool.query(
    `INSERT INTO students
       (national_id_enc, national_id_hash, reg_number, full_name, phone, email,
        password_hash, role, status, approved_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'staff', 'approved', UTC_TIMESTAMP())`,
    [
      encryptNationalId(staffNationalId),
      hashNationalId(staffNationalId),
      staffReg,
      "Staff Test",
      "0711000000",
      `staff${stamp}@test.ac.ke`,
      await bcrypt.hash("StaffPass123", 12),
    ],
  );

  const staff = (
    await call("POST", "/auth/login", {
      regNumber: staffReg,
      password: "StaffPass123",
    })
  ).cookie;
  const student = (
    await call("POST", "/auth/login", {
      regNumber: studentReg,
      password: "Password123",
    })
  ).cookie;
  checks.staffLoggedIn = !!staff;

  const [[sRow]] = await pool.query<any[]>(
    "SELECT id FROM students WHERE reg_number = ?",
    [studentReg],
  );
  const studentId: number = sRow.id;

  try {
    // Known starting balance and a lunch dish that is available
    await pool.query("UPDATE wallets SET balance = 500 WHERE student_id = ?", [
      studentId,
    ]);
    const menu = await call("GET", "/menu");
    const lunch = menu.data?.sessions?.find((s: any) => s.key === "lunch");
    const dish = lunch?.items?.find((i: any) => i.availability > 0);
    const dishId: number = dish?.dishId;
    const price: number = dish?.price;
    checks.dishFound = typeof dishId === "number";

    // Access rules
    checks.studentCannotRedeem =
      (
        await call(
          "POST",
          "/staff/meals/redeem",
          {
            regNumber: studentReg,
            sessionKey: "lunch",
            items: [{ dishId, qty: 1 }],
          },
          student,
        )
      ).status === 403;
    checks.anonymousBlocked =
      (
        await call("POST", "/staff/meals/redeem", {
          regNumber: studentReg,
          sessionKey: "lunch",
          items: [{ dishId, qty: 1 }],
        })
      ).status === 401;

    // Happy path: quantity 2, priced by the server
    const ok = await call(
      "POST",
      "/staff/meals/redeem",
      {
        regNumber: studentReg,
        sessionKey: "lunch",
        items: [{ dishId, qty: 2 }],
      },
      staff,
    );
    console.log("redeem response =", ok.status, JSON.stringify(ok.data));

    checks.redeemCreated =
      ok.status === 201 && typeof ok.data?.mealId === "number";
    checks.totalFromServerPrice = ok.data?.total === price * 2;
    checks.balanceReduced = ok.data?.balanceAfter === 500 - price * 2;

    const [[bal]] = await pool.query<any[]>(
      "SELECT balance FROM wallets WHERE student_id = ?",
      [studentId],
    );
    checks.walletMatchesResponse = Number(bal.balance) === 500 - price * 2;

    // One debit row exists for this meal
    const [[debit]] = await pool.query<any[]>(
      `SELECT COUNT(*) AS n FROM wallet_transactions WHERE student_id = ? AND type = 'debit' AND ref = ?`,
      [studentId, `meal:${ok.data?.mealId}`],
    );
    checks.debitRowWritten = Number(debit.n) === 1;

    // The meal appears on the student's statement
    const stmt = await call("GET", "/statements?limit=5", undefined, student);
    checks.statementShowsMeal =
      stmt.data?.items?.some(
        (i: any) => i.kind === "meal" && i.type === "debit",
      ) === true;

    // Quantity 3, as in the chapati example: one line, total = 3 × price
    const three = await call(
      "POST",
      "/staff/meals/redeem",
      {
        regNumber: studentReg,
        sessionKey: "lunch",
        items: [{ dishId, qty: 3 }],
      },
      staff,
    );
    checks.quantityThreeCharged =
      three.status === 201 && three.data?.total === price * 3;

    // A dish that is not on today's menu for the session is refused
    const badDish = await call(
      "POST",
      "/staff/meals/redeem",
      {
        regNumber: studentReg,
        sessionKey: "lunch",
        items: [{ dishId: 999999, qty: 1 }],
      },
      staff,
    );
    checks.unknownDishRefused =
      badDish.status === 422 &&
      badDish.data?.error?.code === "DISH_NOT_ON_MENU";

    // Insufficient balance is refused, and nothing is written
    await pool.query("UPDATE wallets SET balance = 10 WHERE student_id = ?", [
      studentId,
    ]);
    const poor = await call(
      "POST",
      "/staff/meals/redeem",
      {
        regNumber: studentReg,
        sessionKey: "lunch",
        items: [{ dishId, qty: 1 }],
      },
      staff,
    );
    checks.insufficientRefused =
      poor.status === 422 && poor.data?.error?.code === "INSUFFICIENT_BALANCE";

    const [[still]] = await pool.query<any[]>(
      "SELECT balance FROM wallets WHERE student_id = ?",
      [studentId],
    );
    checks.refusedWritesNothing = Number(still.balance) === 10;

    // Race: two redemptions at once, balance covers exactly one meal
    await pool.query("UPDATE wallets SET balance = ? WHERE student_id = ?", [
      price + 5,
      studentId,
    ]);
    const body = {
      regNumber: studentReg,
      sessionKey: "lunch",
      items: [{ dishId, qty: 1 }],
    };
    const [r1, r2] = await Promise.all([
      call("POST", "/staff/meals/redeem", body, staff),
      call("POST", "/staff/meals/redeem", body, staff),
    ]);
    const successes = [r1, r2].filter((r) => r.status === 201).length;
    checks.raceOnlyOneSucceeds = successes === 1;

    const [[raced]] = await pool.query<any[]>(
      "SELECT balance FROM wallets WHERE student_id = ?",
      [studentId],
    );
    checks.raceNeverOverdraws = Number(raced.balance) === 5;
  } finally {
    // Cleanup runs even if a check throws, so the next run starts clean.
    await pool.query(
      "DELETE mi FROM meal_items mi JOIN meals m ON m.id = mi.meal_id WHERE m.student_id = ?",
      [studentId],
    );
    await pool.query("DELETE FROM meals WHERE student_id = ?", [studentId]);
    await pool.query("DELETE FROM wallet_transactions WHERE student_id = ?", [
      studentId,
    ]);
    await pool.query("UPDATE wallets SET balance = 0 WHERE student_id = ?", [
      studentId,
    ]);
    await pool.query("DELETE FROM students WHERE reg_number = ?", [staffReg]);
  }

  console.table(checks);
  await pool.end();

  const passed = Object.values(checks).every(Boolean);
  console.log(passed ? "S9A PASSED" : "S9A FAILED");
  process.exit(passed ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
