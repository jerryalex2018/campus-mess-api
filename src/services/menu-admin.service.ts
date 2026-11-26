import type { ResultSetHeader } from "mysql2";
import { E } from "../lib/errors";
import { cache } from "../lib/cache";
import { withTransaction } from "../lib/transaction";
import { dishesRepo } from "../repositories/dishes.repo";
import { menuCacheKey } from "./menu.service";
import { pool } from "../config/db";

export async function addMenuItem(input: {
  date: string;
  sessionKey: "morning" | "lunch" | "dinner";
  dishId: number;
}) {
  const id = await withTransaction(async (conn) => {
    const sessionId = await dishesRepo.findSessionIdByKey(
      conn,
      input.sessionKey,
    );
    if (sessionId == null) throw E.unknownSession();

    const dish = await dishesRepo.findActiveById(conn, input.dishId);
    if (!dish) throw E.notFound("Dish");
    if (!dish.active) throw E.dishInactive();

    try {
      const [res] = await conn.query<ResultSetHeader>(
        `INSERT INTO menu_items (date, session_id, dish_id) VALUES (?, ?, ?)`,
        [input.date, sessionId, input.dishId],
      );
      return res.insertId;
    } catch (err: any) {
      if (err?.code === "ER_DUP_ENTRY") throw E.duplicateMenuItem();
      throw err;
    }
  });

  cache.delete(menuCacheKey(input.date));
  return { menuItemId: id };
}

export async function removeMenuItem(menuItemId: number) {
  const [[row]] = await pool.query<any[]>(
    `SELECT DATE_FORMAT(date, '%Y-%m-%d') AS date FROM menu_items WHERE id = ?`,
    [menuItemId],
  );
  if (!row) throw E.notFoundMenuItem();

  const [[history]] = await pool.query<any[]>(
    "SELECT COUNT(*) AS n FROM availability_log WHERE menu_item_id = ?",
    [menuItemId],
  );
  if (Number(history.n) > 0) throw E.menuItemHasHistory();

  await pool.query("DELETE FROM menu_items WHERE id = ?", [menuItemId]);
  cache.delete(menuCacheKey(row.date));

  return { removed: true };
}

export async function listDishes() {
  const dishes = await dishesRepo.listAll();
  return dishes.map((d) => ({
    id: d.id,
    name: d.name,
    active: Boolean(d.active),
  }));
}
