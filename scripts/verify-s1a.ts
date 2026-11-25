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

async function findPending(adminCookie: string | undefined, regNumber: string) {
  const list = await call(
    "GET",
    "/admin/signups?status=pending&limit=100",
    undefined,
    adminCookie,
  );
  return list.data?.items?.find((i: any) => i.regNumber === regNumber);
}

async function main() {
  // Step 1-3: a new student signs up, then is blocked before approval
  const pendingReg = `STU${stamp}`;
  const pendingBody = {
    nationalId: `9${stamp}`,
    regNumber: pendingReg,
    fullName: "Verify Student",
    phone: "0712345678",
    email: `pending${stamp}@test.ac.ke`,
    password: "Password123",
  };

  const signup = await call("POST", "/auth/signup", pendingBody);
  checks.signupAccepted =
    signup.status === 202 && signup.data?.status === "pending";
  checks.signupNoSession = !signup.cookie;

  const dup = await call("POST", "/auth/signup", pendingBody);
  checks.duplicateBlocked = dup.status === 409;

  const pendingLogin = await call("POST", "/auth/login", {
    regNumber: pendingReg,
    password: "Password123",
  });
  checks.pendingLoginBlocked =
    pendingLogin.status === 403 &&
    pendingLogin.data?.error?.code === "ACCOUNT_PENDING";

  // Step 4-6: admin logs in, guards work, pending list shows the student
  const adminLogin = await call("POST", "/auth/login", {
    regNumber: "ADMIN001",
    password: "AdminPass123",
  });
  checks.adminLogin = adminLogin.status === 200 && !!adminLogin.cookie;
  const adminCookie = adminLogin.cookie;

  const anon = await call("GET", "/admin/signups");
  checks.adminRequiresAuth = anon.status === 401;

  const item = await findPending(adminCookie, pendingReg);
  checks.pendingListed = !!item;
  checks.nationalIdDecryptedForAdmin =
    item?.nationalId === pendingBody.nationalId;

  // Step 7-8: approve once, approve again is rejected
  const approve = await call(
    "POST",
    `/admin/signups/${item?.id}/approve`,
    undefined,
    adminCookie,
  );
  checks.approved = approve.status === 200;

  const again = await call(
    "POST",
    `/admin/signups/${item?.id}/approve`,
    undefined,
    adminCookie,
  );
  checks.doubleApproveBlocked = again.status === 409;

  // Step 9-11: approved student logs in, /me works, admin routes are blocked
  const studentLogin = await call("POST", "/auth/login", {
    regNumber: pendingReg,
    password: "Password123",
  });
  checks.approvedLogin = studentLogin.status === 200 && !!studentLogin.cookie;
  const studentCookie = studentLogin.cookie;

  const me = await call("GET", "/auth/me", undefined, studentCookie);
  checks.meWorks = me.status === 200 && me.data?.user?.regNumber === pendingReg;

  const forbidden = await call(
    "GET",
    "/admin/signups",
    undefined,
    studentCookie,
  );
  checks.nonAdminBlocked = forbidden.status === 403;

  // Step 12: wallet created at approval with balance 0
  const [walletRows] = await pool.query<any[]>(
    `SELECT w.balance FROM wallets w JOIN students s ON s.id = w.student_id WHERE s.reg_number = ?`,
    [pendingReg],
  );
  checks.walletCreated = walletRows.length === 1 && walletRows[0].balance === 0;

  // Step 13-14: reject flow
  const rejReg = `REJ${stamp}`;
  await call("POST", "/auth/signup", {
    ...pendingBody,
    nationalId: `8${stamp}`,
    regNumber: rejReg,
    email: `rej${stamp}@test.ac.ke`,
  });

  const rejItem = await findPending(adminCookie, rejReg);
  const reject = await call(
    "POST",
    `/admin/signups/${rejItem?.id}/reject`,
    { reason: "Verification test rejection" },
    adminCookie,
  );
  checks.rejected = reject.status === 200;

  const rejLogin = await call("POST", "/auth/login", {
    regNumber: rejReg,
    password: "Password123",
  });
  checks.rejectedLoginBlocked =
    rejLogin.status === 403 &&
    rejLogin.data?.error?.code === "ACCOUNT_REJECTED";

  console.table(checks);
  await pool.end();

  const passed = Object.values(checks).every(Boolean);
  console.log(passed ? "S1A PASSED" : "S1A FAILED");
  process.exit(passed ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
