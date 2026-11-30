import type { PoolConnection } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";

export const mealsRepo = {
  /** Locks the wallet so two redemptions for the same student run one after the other. */
  async lockWallet(
    conn: PoolConnection,
    studentId: number,
  ): Promise<number | null> {
    const [[row]] = await conn.query<any[]>(
      "SELECT balance FROM wallets WHERE student_id = ? FOR UPDATE",
      [studentId],
    );
    return row ? Number(row.balance) : null;
  },

  async setBalance(
    conn: PoolConnection,
    studentId: number,
    balance: number,
  ): Promise<void> {
    await conn.query("UPDATE wallets SET balance = ? WHERE student_id = ?", [
      balance,
      studentId,
    ]);
  },

  /** Prices come from dishes.price, read under the same transaction, never from the client. */
  async priceDishesOnMenu(
    conn: PoolConnection,
    date: string,
    sessionKey: string,
    dishIds: number[],
  ): Promise<
    Array<{ dishId: number; name: string; price: number; availability: number }>
  > {
    const [rows] = await conn.query<RowDataPacket[]>(
      `SELECT d.id AS dishId, d.name, d.price, mi.availability_level AS availability
         FROM menu_items mi
         JOIN meal_sessions ms ON ms.id = mi.session_id
         JOIN dishes d ON d.id = mi.dish_id
        WHERE mi.date = ? AND ms.\`key\` = ? AND mi.dish_id IN (?) AND d.active = 1`,
      [date, sessionKey, dishIds],
    );
    return rows as any;
  },

  async insertMeal(
    conn: PoolConnection,
    d: {
      studentId: number;
      sessionKey: string;
      staffId: number;
      total: number;
    },
  ): Promise<number> {
    const [[session]] = await conn.query<any[]>(
      "SELECT id FROM meal_sessions WHERE `key` = ?",
      [d.sessionKey],
    );
    const [res] = await conn.query<any>(
      `INSERT INTO meals (student_id, session_id, created_by_staff, total) VALUES (?, ?, ?, ?)`,
      [d.studentId, session.id, d.staffId, d.total],
    );
    return res.insertId as number;
  },

  async insertItems(
    conn: PoolConnection,
    mealId: number,
    items: Array<{ dishId: number; qty: number; unitPrice: number }>,
  ): Promise<void> {
    for (const i of items) {
      await conn.query(
        "INSERT INTO meal_items (meal_id, dish_id, qty, unit_price) VALUES (?, ?, ?, ?)",
        [mealId, i.dishId, i.qty, i.unitPrice],
      );
    }
  },

  async insertDebit(
    conn: PoolConnection,
    d: {
      studentId: number;
      amount: number;
      balanceAfter: number;
      mealId: number;
    },
  ): Promise<void> {
    await conn.query(
      `INSERT INTO wallet_transactions (student_id, type, amount, balance_after, ref)
       VALUES (?, 'debit', ?, ?, ?)`,
      [d.studentId, d.amount, d.balanceAfter, `meal:${d.mealId}`],
    );
  },
};
