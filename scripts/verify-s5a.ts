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
  // Admin session
  const adminLogin = await call("POST", "/auth/login", {
    regNumber: "ADMIN001",
    password: "AdminPass123",
  });
  const admin = adminLogin.cookie;

  // New student: sign up, then approve
  const reg = `WAL${stamp}`;
  await call("POST", "/auth/signup", {
    nationalId: `6${stamp}`,
    regNumber: reg,
    fullName: "Wallet Test",
    phone: "0712345678",
    email: `wal${stamp}@test.ac.ke`,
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
  checks.studentReady = typeof studentId === "number" && !!student;

  // Access rules
  const anon = await call("GET", "/wallet");
  checks.anonymousBlocked = anon.status === 401;

  const asAdmin = await call("GET", "/wallet", undefined, admin);
  checks.adminForbidden = asAdmin.status === 403;

  // Response shape and headers
  const res = await fetch(`${BASE}/wallet`, { headers: { Cookie: student! } });
  const body: any = await res.json();
  checks.statusOk = res.status === 200;
  checks.noStoreHeader = (res.headers.get("cache-control") ?? "").includes(
    "no-store",
  );
  checks.shapeOk =
    typeof body.balance === "number" &&
    typeof body.tier === "string" &&
    typeof body.totalLoaded === "number" &&
    typeof body.mealsSpent === "number";

  // New wallet starts at zero
  checks.startsAtZero = body.balance === 0 && body.tier === "low";
  checks.totalsStartAtZero = body.totalLoaded === 0 && body.mealsSpent === 0;

  // Band edges: each balance must map to its band
  const cases: Array<[number, string]> = [
    [150, "low"],
    [200, "low"],
    [201, "warn"],
    [499, "warn"],
    [500, "normal"],
    [1199, "normal"],
    [1200, "good"],
    [5000, "good"],
  ];

  for (const [amount, expected] of cases) {
    await pool.query("UPDATE wallets SET balance = ? WHERE student_id = ?", [
      amount,
      studentId,
    ]);
    const r = await call("GET", "/wallet", undefined, student);
    checks[`balance_${amount}_${expected}`] =
      r.status === 200 &&
      r.data?.balance === amount &&
      r.data?.tier === expected;
  }

  // Put the test wallet back to zero
  await pool.query("UPDATE wallets SET balance = 0 WHERE student_id = ?", [
    studentId,
  ]);

  console.table(checks);
  await pool.end();

  const passed = Object.values(checks).every(Boolean);
  console.log(passed ? "S5A PASSED" : "S5A FAILED");
  process.exit(passed ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
