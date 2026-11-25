import { pool } from "../src/config/db";

const BASE = "http://localhost:4000/api";
const TEST_DATE = "2030-01-15";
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
  // Admin login
  const login = await call("POST", "/auth/login", {
    regNumber: "ADMIN001",
    password: "AdminPass123",
  });
  const admin = login.cookie;
  checks.adminLogin = login.status === 200 && !!admin;

  // Students cannot reach admin menu routes
  const student = await call("GET", "/admin/menu-items/dishes");
  checks.anonymousBlocked = student.status === 401;

  // Dish list
  const dishes = await call(
    "GET",
    "/admin/menu-items/dishes",
    undefined,
    admin,
  );
  checks.dishListLoaded =
    dishes.status === 200 && dishes.data.items.length >= 1;
  const dish = dishes.data?.items?.[0];

  // Add dish to a session on the test date
  const add = await call(
    "POST",
    "/admin/menu-items",
    { date: TEST_DATE, sessionKey: "lunch", dishId: dish?.id },
    admin,
  );
  checks.addReturns201 =
    add.status === 201 && typeof add.data?.menuItemId === "number";
  const menuItemId: number = add.data?.menuItemId;

  // Adding the same dish again is a duplicate
  const dup = await call(
    "POST",
    "/admin/menu-items",
    { date: TEST_DATE, sessionKey: "lunch", dishId: dish?.id },
    admin,
  );
  checks.duplicateRejected = dup.status === 409;

  // Unknown session is rejected by validation
  const badSession = await call(
    "POST",
    "/admin/menu-items",
    { date: TEST_DATE, sessionKey: "brunch", dishId: dish?.id },
    admin,
  );
  checks.unknownSessionRejected = badSession.status === 422;

  // The new item shows on the public menu for that date
  const menu = await call("GET", `/menu?date=${TEST_DATE}`);
  const lunch = menu.data?.sessions?.find((s: any) => s.key === "lunch");
  checks.visibleOnPublicMenu =
    lunch?.items?.some((i: any) => i.menuItemId === menuItemId) === true;
  checks.defaultAvailabilityIs100 =
    lunch?.items?.find((i: any) => i.menuItemId === menuItemId)
      ?.availability === 100;

  // Availability change: valid step is accepted
  const avail = await call(
    "PATCH",
    `/admin/menu-items/${menuItemId}/availability`,
    { level: 30 },
    admin,
  );
  checks.availabilityUpdated =
    avail.status === 200 &&
    avail.data?.level === 30 &&
    avail.data?.changed === true;

  // Same value again is a no-op
  const same = await call(
    "PATCH",
    `/admin/menu-items/${menuItemId}/availability`,
    { level: 30 },
    admin,
  );
  checks.sameLevelNoChange =
    same.status === 200 && same.data?.changed === false;

  // Invalid step is rejected
  const badLevel = await call(
    "PATCH",
    `/admin/menu-items/${menuItemId}/availability`,
    { level: 45 },
    admin,
  );
  checks.invalidLevelRejected = badLevel.status === 422;

  // Public menu reflects the change immediately (cache was cleared)
  const after = await call("GET", `/menu?date=${TEST_DATE}`);
  const afterItem = after.data?.sessions
    ?.find((s: any) => s.key === "lunch")
    ?.items?.find((i: any) => i.menuItemId === menuItemId);
  checks.publicMenuUpdatedAfterChange = afterItem?.availability === 30;

  // Audit row was written, with the admin as the actor
  const [[log]] = await pool.query<any[]>(
    `SELECT from_level, to_level, admin_id FROM availability_log
      WHERE menu_item_id = ? ORDER BY id DESC LIMIT 1`,
    [menuItemId],
  );
  checks.auditRowWritten =
    log?.from_level === 100 && log?.to_level === 30 && log?.admin_id != null;

  // Cleanup: remove the audit rows first (foreign key), then the menu item
  await pool.query("DELETE FROM availability_log WHERE menu_item_id = ?", [
    menuItemId,
  ]);
  const removed = await call(
    "DELETE",
    `/admin/menu-items/${menuItemId}`,
    undefined,
    admin,
  );
  checks.removeWorks = removed.status === 200 && removed.data?.removed === true;

  console.table(checks);
  await pool.end();

  const passed = Object.values(checks).every(Boolean);
  console.log(passed ? "S3A PASSED" : "S3A FAILED");
  process.exit(passed ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
