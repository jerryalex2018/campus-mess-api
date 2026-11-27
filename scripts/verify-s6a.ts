import { pool } from "../src/config/db";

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
  // Admin, and a fresh approved student
  const adminLogin = await call("POST", "/auth/login", {
    regNumber: "ADMIN001",
    password: "AdminPass123",
  });
  const admin = adminLogin.cookie;

  const reg = `STM${stamp}`;
  await call("POST", "/auth/signup", {
    nationalId: `5${stamp}`,
    regNumber: reg,
    fullName: "Statement Test",
    phone: "0712345678",
    email: `stm${stamp}@test.ac.ke`,
    password: "Password123",
  });
  const pending = await call(
    "GET",
    "/admin/signups?status=pending&limit=100",
    undefined,
    admin,
  );
  const item = pending.data?.items?.find((i: any) => i.regNumber === reg);
  await call("POST", `/admin/signups/${item?.id}/approve`, undefined, admin);

  const studentLogin = await call("POST", "/auth/login", {
    regNumber: reg,
    password: "Password123",
  });
  const student = studentLogin.cookie;
  const studentId: number = studentLogin.data?.user?.id;

  try {
    // Known history, written directly so the totals are exact
    await pool.query("UPDATE wallets SET balance = 0 WHERE student_id = ?", [
      studentId,
    ]);

    const credits = [500, 1000];
    const debits = [80, 250];
    let running = 0;

    for (let i = 0; i < credits.length; i++) {
      running += credits[i];
      await pool.query(
        `INSERT INTO wallet_transactions (student_id, type, amount, balance_after, ref, created_at)
         VALUES (?, 'credit', ?, ?, ?, DATE_SUB(NOW(), INTERVAL ? MINUTE))`,
        [studentId, credits[i], running, `topup:test${stamp}${i}`, 10 - i],
      );
    }

    // Each debit needs a real meal record, so the statement can describe what was eaten.
    const [[sessionRow]] = await pool.query<any[]>(
      "SELECT id FROM meal_sessions WHERE `key` = 'lunch'",
    );
    const [[dishRow]] = await pool.query<any[]>(
      "SELECT id, price FROM dishes WHERE active = 1 LIMIT 1",
    );
    const [[staffRow]] = await pool.query<any[]>(
      "SELECT id FROM students WHERE role = 'admin' LIMIT 1",
    );

    for (let i = 0; i < debits.length; i++) {
      running -= debits[i];

      const [mealRes] = await pool.query<any>(
        `INSERT INTO meals (student_id, session_id, created_by_staff, total, created_at)
         VALUES (?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL ? MINUTE))`,
        [studentId, sessionRow.id, staffRow.id, debits[i], 5 - i],
      );
      const mealId: number = mealRes.insertId;

      await pool.query(
        `INSERT INTO meal_items (meal_id, dish_id, qty, unit_price) VALUES (?, ?, 1, ?)`,
        [mealId, dishRow.id, debits[i]],
      );

      await pool.query(
        `INSERT INTO wallet_transactions (student_id, type, amount, balance_after, ref, created_at)
         VALUES (?, 'debit', ?, ?, ?, DATE_SUB(NOW(), INTERVAL ? MINUTE))`,
        [studentId, debits[i], running, `meal:${mealId}`, 5 - i],
      );
    }

    await pool.query("UPDATE wallets SET balance = ? WHERE student_id = ?", [
      running,
      studentId,
    ]);

    // Access rules
    checks.anonymousBlocked = (await call("GET", "/statements")).status === 401;
    checks.adminForbidden =
      (await call("GET", "/statements", undefined, admin)).status === 403;

    // Statements: order, shape, and page size
    const page1 = await call("GET", "/statements?limit=2", undefined, student);
    checks.page1Ok = page1.status === 200 && Array.isArray(page1.data?.items);
    checks.pageSizeHonoured = page1.data?.items?.length === 2;
    checks.hasNextCursor = typeof page1.data?.nextCursor === "string";
    checks.newestFirst =
      page1.data?.items?.length === 2 &&
      new Date(page1.data.items[0].createdAt) >=
        new Date(page1.data.items[1].createdAt);
    checks.shapeOk =
      page1.data?.items?.every(
        (r: any) =>
          typeof r.amount === "number" &&
          typeof r.balanceAfter === "number" &&
          ["meal", "topup"].includes(r.kind) &&
          typeof r.description === "string",
      ) === true;

    // Cursor pages cover all four rows exactly once
    const seen: number[] = [];
    let cursor: string | null = null;
    let guard = 0;
    do {
      const path = `/statements?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
      const page: any = await call("GET", path, undefined, student);
      for (const r of page.data?.items ?? []) seen.push(r.id);
      cursor = page.data?.nextCursor ?? null;
      guard++;
    } while (cursor && guard < 10);
    checks.cursorCoversAllOnce = seen.length === 4 && new Set(seen).size === 4;

    // Bad cursor is rejected
    checks.badCursorRejected =
      (await call("GET", "/statements?cursor=not-a-cursor", undefined, student))
        .status === 422;

    // Estimates: a day with no ticked dishes sums the whole menu
    const [[todayRow]] = await pool.query<any[]>(
      "SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS d",
    );
    const todayStr: string = todayRow.d;

    const day = await call(
      "POST",
      "/estimates",
      { scope: "day", date: todayStr, dishIds: [] },
      student,
    );
    checks.dayEstimateOk = day.status === 200 && day.data?.dates?.length === 1;
    const dayTotal = day.data?.lines?.reduce(
      (s: number, l: any) => s + l.price,
      0,
    );
    checks.dayTotalMatchesLines = day.data?.total === dayTotal;

    // Session estimate contains only that session
    const lunch = await call(
      "POST",
      "/estimates",
      { scope: "session", date: todayStr, session: "lunch", dishIds: [] },
      student,
    );
    checks.sessionOnlyLunch =
      lunch.status === 200 &&
      lunch.data?.lines?.every((l: any) => l.session === "lunch") === true;

    // Session scope without a session is rejected
    const noSession = await call(
      "POST",
      "/estimates",
      { scope: "session", date: todayStr },
      student,
    );
    checks.sessionRequiresSession = noSession.status === 422;

    // Week covers seven consecutive dates
    const week = await call(
      "POST",
      "/estimates",
      { scope: "week", date: todayStr, dishIds: [] },
      student,
    );
    checks.weekHasSevenDates =
      week.status === 200 && week.data?.dates?.length === 7;
    checks.weekStartsToday = week.data?.dates?.[0] === todayStr;

    // Ticked dishes narrow the estimate
    const firstDish = day.data?.lines?.[0];
    if (firstDish) {
 
      const ticked = await call(
        "POST",
        "/estimates",
        { scope: "day", date: todayStr, dishIds: [firstDish.dishId] },
        student,
      );
          
      checks.tickedNarrowsEstimate =
        ticked.status === 200 && ticked.data?.count <= day.data.count;
    } else {
      checks.tickedNarrowsEstimate = false;
    }
  } finally {
    // Cleanup runs even if a check throws, so the next run starts clean.
    await pool.query("DELETE FROM wallet_transactions WHERE student_id = ?", [
      studentId,
    ]);
    await pool.query("UPDATE wallets SET balance = 0 WHERE student_id = ?", [
      studentId,
    ]);
  }

  console.table(checks);
  await pool.end();

  const passed = Object.values(checks).every(Boolean);
  console.log(passed ? "S6A PASSED" : "S6A FAILED");
  process.exit(passed ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
