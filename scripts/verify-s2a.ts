import { pool } from "../src/config/db";
import { nairobiToday } from "../src/lib/time";

const BASE = "http://localhost:4000/api";
const LEVELS = [100, 70, 50, 30, 20, 10, 0];

async function get(path: string) {
  const res = await fetch(`${BASE}${path}`);
  const body: any = await res.json().catch(() => null);
  return { status: res.status, body };
}

async function main() {
  const checks: Record<string, boolean> = {};

  const [[row]] = await pool.query<any[]>(
    "SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS d",
  );
  const today: string = row.d;

  // Seeded day
  const menu = await get(`/menu?date=${today}`);
  checks.status200 = menu.status === 200;
  checks.dateEchoed = menu.body?.date === today;
  checks.threeSessions = menu.body?.sessions?.length === 3;
  checks.sessionOrder =
    menu.body?.sessions?.map((s: any) => s.key).join(",") ===
    "morning,lunch,dinner";

  const items: any[] = menu.body?.sessions?.flatMap((s: any) => s.items) ?? [];
  checks.nineDishes = items.length === 9;
  checks.itemShape = items.every(
    (i) =>
      typeof i.menuItemId === "number" &&
      typeof i.name === "string" &&
      Number.isInteger(i.price) &&
      "imageUrl" in i &&
      LEVELS.includes(i.availability),
  );
  checks.defaultAvailability100 = items.every((i) => i.availability === 100);
  checks.startTimeFormat = menu.body?.sessions?.every((s: any) =>
    /^\d{2}:\d{2}$/.test(s.startTime),
  );

  // Cache returns the same payload on a second call
  const again = await get(`/menu?date=${today}`);
  checks.cacheConsistent =
    JSON.stringify(again.body) === JSON.stringify(menu.body);

  // Empty day still returns the three sessions
  const empty = await get("/menu?date=2000-01-01");
  checks.emptyDayKeepsSessions =
    empty.status === 200 &&
    empty.body?.sessions?.length === 3 &&
    empty.body.sessions.every((s: any) => s.items.length === 0);

  // Default date is today in Nairobi
  const noDate = await get("/menu");
  checks.defaultIsNairobiToday =
    noDate.status === 200 && noDate.body?.date === nairobiToday();

  // Bad input is rejected with 422
  checks.badFormatRejected = (await get("/menu?date=tomorrow")).status === 422;
  checks.impossibleDateRejected =
    (await get("/menu?date=2026-13-45")).status === 422;

  console.table(checks);
  await pool.end();

  const passed = Object.values(checks).every(Boolean);
  console.log(passed ? "S2A PASSED" : "S2A FAILED");
  process.exit(passed ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
