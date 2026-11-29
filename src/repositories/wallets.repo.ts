import type { PoolConnection } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import { pool } from "../config/db";
import { E } from "../lib/errors";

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

  async balanceOf(studentId: number): Promise<number | null> {
    const [[row]] = await pool.query<any[]>(
      "SELECT balance FROM wallets WHERE student_id = ?",
      [studentId],
    );
    return row?.balance ?? null;
  },

  /** Adds money under a row lock and returns the new balance. */
  async credit(
    conn: PoolConnection,
    studentId: number,
    amount: number,
  ): Promise<number> {
    const [[row]] = await conn.query<any[]>(
      "SELECT balance FROM wallets WHERE student_id = ? FOR UPDATE",
      [studentId],
    );
    if (!row) throw E.notFound("Wallet");

    const next = row.balance + amount;
    await conn.query("UPDATE wallets SET balance = ? WHERE student_id = ?", [
      next,
      studentId,
    ]);
    return next;
  },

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
