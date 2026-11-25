import fs from "node:fs/promises";
import path from "node:path";
import { pool } from "../src/config/db";

async function main() {
  const sql = await fs.readFile(
    path.join(process.cwd(), "db/seeds/001_menu.sql"),
    "utf8",
  );
  await pool.query(sql);
  console.log("seed applied");
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
