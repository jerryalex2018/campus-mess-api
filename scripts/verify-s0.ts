import { pool } from "../src/config/db";

async function count(sql: string): Promise<number> {
  const [[row]] = await pool.query<any[]>(sql);
  return Number(Object.values(row)[0]);
}

async function main() {
  const results = {
    sessionsSeeded:
      (await count("SELECT COUNT(*) AS c FROM meal_sessions")) === 3,
    dishesSeeded: (await count("SELECT COUNT(*) AS c FROM dishes")) >= 9,
    menuForToday:
      (await count(
        "SELECT COUNT(*) AS c FROM menu_items WHERE date = CURDATE()",
      )) === 9,
    migrationRecorded:
      (await count(
        "SELECT COUNT(*) AS c FROM schema_migrations WHERE name = '001_init.sql'",
      )) === 1,
  };

  console.table(results);
  await pool.end();

  if (!Object.values(results).every(Boolean)) {
    console.error("S0 FAILED");
    process.exit(1);
  }
  console.log("S0 PASSED");
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
