import type { PoolConnection } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import { pool } from "../config/db";

export interface WalletSummaryRow extends RowDataPacket {
  balance: number;
  totalLoaded: number;
  mealsSpent: number;
}

export const walletsRepo = {
  async createZero(conn: PoolConnection, studentId: number): Promise<void> {
    await conn.query(
      "INSERT INTO wallets (student_id, balance) VALUES (?, 0)",
      [studentId],
    );
  },

  /** Balance plus lifetime totals, read in one query. Null if the student has no wallet. */
  async summaryFor(studentId: number): Promise<WalletSummaryRow | null> {
    const [rows] = await pool.query<WalletSummaryRow[]>(
      `SELECT w.balance,
              CAST(COALESCE((SELECT SUM(t.amount) FROM wallet_transactions t
                              WHERE t.student_id = w.student_id AND t.type = 'credit'), 0) AS SIGNED) AS totalLoaded,
              CAST(COALESCE((SELECT SUM(t.amount) FROM wallet_transactions t
                              WHERE t.student_id = w.student_id AND t.type = 'debit'), 0) AS SIGNED) AS mealsSpent
         FROM wallets w
        WHERE w.student_id = ?`,
      [studentId],
    );
    return rows[0] ?? null;
  },
};
