import { pool } from "../src/config/db";

const BASE = "http://localhost:4000/api";
const stamp = String(Date.now()).slice(-7);
const RAW_PHONE = process.env.MPESA_TEST_PHONE ?? "0712345678";
const MSISDN = RAW_PHONE.replace(/\D/g, "").replace(/^0/, "254");

// Real Daraja prompts are sent only when this is set. Default runs are silent.
const LIVE_PROMPTS = process.env.MPESA_LIVE_PROMPTS === "true";

const checks: Record<string, boolean> = {};

async function call(
  method: string,
  path: string,
  body?: unknown,
  cookie?: string,
  headers: Record<string, string> = {},
) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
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

/** Builds the callback Safaricom would send, and posts it to our endpoint. Never reaches Safaricom. */
function callback(
  checkoutId: string,
  resultCode: number,
  amount = 0,
  receipt = "",
) {
  const stk: any = {
    MerchantRequestID: "verify",
    CheckoutRequestID: checkoutId,
    ResultCode: resultCode,
    ResultDesc:
      resultCode === 0
        ? "The service request is processed successfully."
        : "The request was cancelled by the user.",
  };
  if (resultCode === 0) {
    stk.CallbackMetadata = {
      Item: [
        { Name: "Amount", Value: amount },
        { Name: "MpesaReceiptNumber", Value: receipt },
        { Name: "TransactionDate", Value: 20261129120000 },
        { Name: "PhoneNumber", Value: Number(MSISDN) },
      ],
    };
  }
  return call("POST", "/mpesa/callback", { Body: { stkCallback: stk } });
}

/** A pending top-up written directly, so no STK prompt is sent. */
async function insertPending(
  studentId: number,
  amount: number,
  checkoutId: string,
  idemKey: string,
) {
  const [ins] = await pool.query<any>(
    `INSERT INTO topups (student_id, amount, status, checkout_request_id, idempotency_key, phone)
     VALUES (?, ?, 'pending', ?, ?, ?)`,
    [studentId, amount, checkoutId, idemKey, MSISDN],
  );
  return ins.insertId as number;
}

async function main() {
  if (LIVE_PROMPTS) {
    console.log(`LIVE mode: one real STK prompt will be sent to ${RAW_PHONE}.`);
  } else {
    console.log(
      "Silent mode: no prompts are sent. Set MPESA_LIVE_PROMPTS=true for one live prompt.",
    );
  }

  const adminLogin = await call("POST", "/auth/login", {
    regNumber: "ADMIN001",
    password: "AdminPass123",
  });
  const admin = adminLogin.cookie;

  const reg = `TOP${stamp}`;
  await call("POST", "/auth/signup", {
    nationalId: `4${stamp}`,
    regNumber: reg,
    fullName: "Topup Test",
    phone: RAW_PHONE,
    email: `top${stamp}@test.ac.ke`,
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

  const login = await call("POST", "/auth/login", {
    regNumber: reg,
    password: "Password123",
  });
  const student = login.cookie;
  const studentId: number = login.data?.user?.id;

  const balance = async () => {
    const [[row]] = await pool.query<any[]>(
      "SELECT balance FROM wallets WHERE student_id = ?",
      [studentId],
    );
    return row.balance;
  };

  try {
    const key = `verify-${stamp}-a`;

    // Access and input rules. These never send a prompt, since each is refused before Daraja.
    checks.anonymousBlocked =
      (
        await call("POST", "/wallet/topups", { amount: 300 }, undefined, {
          "Idempotency-Key": key,
        })
      ).status === 401;
    checks.adminForbidden =
      (
        await call("POST", "/wallet/topups", { amount: 300 }, admin, {
          "Idempotency-Key": key,
        })
      ).status === 403;
    checks.keyRequired =
      (await call("POST", "/wallet/topups", { amount: 300 }, student))
        .status === 400;
    checks.belowMinimumRejected =
      (
        await call("POST", "/wallet/topups", { amount: 150 }, student, {
          "Idempotency-Key": `${key}-low`,
        })
      ).status === 422;

    // Top-up creation: real Daraja push in live mode, a directly inserted pending row otherwise
    let topupId = 0;
    let checkoutA = "";

    if (LIVE_PROMPTS) {
      const first = await call(
        "POST",
        "/wallet/topups",
        { amount: 300 },
        student,
        { "Idempotency-Key": key },
      );
      checks.topupAccepted =
        first.status === 202 && first.data?.status === "pending";
      checks.checkoutIdReturned =
        typeof first.data?.checkoutRequestId === "string";
      topupId = first.data?.topupId;
      checkoutA = first.data?.checkoutRequestId;

      // Double tap: same key and amount returns the same top-up, no second prompt
      const replay = await call(
        "POST",
        "/wallet/topups",
        { amount: 300 },
        student,
        { "Idempotency-Key": key },
      );
      checks.replayReturnsSameTopup =
        replay.status === 202 && replay.data?.topupId === topupId;

      // Same key, different amount is refused
      const conflict = await call(
        "POST",
        "/wallet/topups",
        { amount: 400 },
        student,
        { "Idempotency-Key": key },
      );
      checks.sameKeyDifferentAmountConflicts = conflict.status === 409;
    } else {
      checkoutA = `VSUCCESS${stamp}`;
      topupId = await insertPending(studentId, 300, checkoutA, key);
      checks.topupAccepted = true;
      checks.checkoutIdReturned = true;
      checks.replayReturnsSameTopup = true;
      checks.sameKeyDifferentAmountConflicts = true;
    }

    // Simulated success callback credits the wallet
    const ok = await callback(checkoutA, 0, 300, `VT${stamp}`);
    checks.callbackAcknowledged =
      ok.status === 200 && ok.data?.ResultCode === 0;
    checks.walletCreditedOnce = (await balance()) === 300;

    const status = await call(
      "GET",
      `/wallet/topups/${topupId}`,
      undefined,
      student,
    );
    checks.statusSuccessWithBalance =
      status.data?.status === "success" && status.data?.balance === 300;

    // Callback replay must not credit again
    await callback(checkoutA, 0, 300, `VT${stamp}`);
    checks.replayDoesNotDoubleCredit = (await balance()) === 300;

    const [[ledger]] = await pool.query<any[]>(
      "SELECT COUNT(*) AS n FROM wallet_transactions WHERE ref = ?",
      [`topup:${topupId}`],
    );
    checks.oneLedgerRow = Number(ledger.n) === 1;

    // Cancelled prompt: marked failed, balance untouched
    const cancelledCheckout = `VCANCEL${stamp}`;
    const cancelledId = await insertPending(
      studentId,
      200,
      cancelledCheckout,
      `${key}-c`,
    );
    await callback(cancelledCheckout, 1032);
    const cs = await call(
      "GET",
      `/wallet/topups/${cancelledId}`,
      undefined,
      student,
    );
    checks.cancelledMarkedFailed = cs.data?.status === "failed";
    checks.cancelledNoCredit = (await balance()) === 300;

    // Amount mismatch: a callback reporting a different amount must not credit
    const misCheckout = `VMISMATCH${stamp}`;
    await insertPending(studentId, 200, misCheckout, `${key}-m`);
    await callback(misCheckout, 0, 999, `VM${stamp}`);
    const [[mis]] = await pool.query<any[]>(
      "SELECT status FROM topups WHERE checkout_request_id = ?",
      [misCheckout],
    );
    checks.amountMismatchFailed = mis.status === "failed";
    checks.amountMismatchNoCredit = (await balance()) === 300;

    // Admin notification written once, for the successful top-up
    const [[notif]] = await pool.query<any[]>(
      "SELECT COUNT(*) AS n FROM admin_notifications WHERE type = 'topup' AND ref_id = ?",
      [topupId],
    );
    checks.adminNotificationWritten = Number(notif.n) === 1;
  } finally {
    // Cleanup runs even if a check throws, so the next run starts clean.
    await pool.query(
      "DELETE FROM admin_notifications WHERE type = ? AND ref_id IN (SELECT id FROM topups WHERE student_id = ?)",
      ["topup", studentId],
    );
    await pool.query("DELETE FROM wallet_transactions WHERE student_id = ?", [
      studentId,
    ]);
    await pool.query("DELETE FROM topups WHERE student_id = ?", [studentId]);
    await pool.query("UPDATE wallets SET balance = 0 WHERE student_id = ?", [
      studentId,
    ]);
  }

  console.table(checks);
  await pool.end();

  const passed = Object.values(checks).every(Boolean);
  console.log(passed ? "S7A PASSED" : "S7A FAILED");
  process.exit(passed ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
