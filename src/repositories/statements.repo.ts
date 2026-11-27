import type { RowDataPacket } from "mysql2";
import { pool } from "../config/db";

export interface StatementRow extends RowDataPacket {
  id: number;
  type: "credit" | "debit";
  amount: number;
  balance_after: number;
  ref: string;
  created_at: Date;
}

export const statementsRepo = {
  /**
   * Newest first. The cursor is (created_at, id), so pages stay stable.
   * Fetches limit + 1 rows so the caller can tell whether another page exists.
   */
  async page(
    studentId: number,
    limit: number,
    after: { t: string; id: number } | null,
  ) {
    const params: unknown[] = [studentId];
    let where = "student_id = ?";

    if (after) {
      where += " AND (created_at < ? OR (created_at = ? AND id < ?))";
      params.push(after.t, after.t, after.id);
    }

    params.push(limit + 1);

    const [rows] = await pool.query<StatementRow[]>(
      `SELECT id, type, amount, balance_after, ref, created_at
         FROM wallet_transactions
        WHERE ${where}
        ORDER BY created_at DESC, id DESC
        LIMIT ?`,
      params,
    );
    return rows;
  },
};
