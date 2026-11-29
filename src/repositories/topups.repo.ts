import type { PoolConnection } from "mysql2/promise";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { pool } from "../config/db";

export type Db = typeof pool | PoolConnection;

export interface TopupRow extends RowDataPacket {
  id: number;
  student_id: number;
  amount: number;
  phone: string | null;
  status: "pending" | "success" | "failed";
  checkout_request_id: string | null;
  mpesa_receipt: string | null;
  failure_reason: string | null;
}

const COLUMNS = `id, student_id, amount, phone, status, checkout_request_id, mpesa_receipt, failure_reason`;

export const topupsRepo = {
  async findByIdempotency(
    studentId: number,
    key: string,
  ): Promise<TopupRow | null> {
    const [rows] = await pool.query<TopupRow[]>(
      `SELECT ${COLUMNS} FROM topups WHERE student_id = ? AND idempotency_key = ?`,
      [studentId, key],
    );
    return rows[0] ?? null;
  },

  async findForStudent(
    studentId: number,
    topupId: number,
  ): Promise<TopupRow | null> {
    const [rows] = await pool.query<TopupRow[]>(
      `SELECT ${COLUMNS} FROM topups WHERE id = ? AND student_id = ?`,
      [topupId, studentId],
    );
    return rows[0] ?? null;
  },

  async insertPending(d: {
    studentId: number;
    amount: number;
    idempotencyKey: string;
    phone: string;
  }): Promise<number> {
    const [res] = await pool.query<ResultSetHeader>(
      `INSERT INTO topups (student_id, amount, status, idempotency_key, phone)
       VALUES (?, ?, 'pending', ?, ?)`,
      [d.studentId, d.amount, d.idempotencyKey, d.phone],
    );
    return res.insertId;
  },

  async setCheckoutId(
    topupId: number,
    checkoutRequestId: string,
  ): Promise<void> {
    await pool.query("UPDATE topups SET checkout_request_id = ? WHERE id = ?", [
      checkoutRequestId,
      topupId,
    ]);
  },

  /** Locks the row so a duplicate callback waits here instead of racing. */
  async lockByCheckoutId(
    conn: PoolConnection,
    checkoutRequestId: string,
  ): Promise<TopupRow | null> {
    const [rows] = await conn.query<TopupRow[]>(
      `SELECT ${COLUMNS} FROM topups WHERE checkout_request_id = ? FOR UPDATE`,
      [checkoutRequestId],
    );
    return rows[0] ?? null;
  },

  async markSuccess(
    conn: PoolConnection,
    topupId: number,
    d: { receipt: string; phone: string; time: string },
  ): Promise<void> {
    await conn.query(
      `UPDATE topups SET status = 'success', mpesa_receipt = ?, phone = ?, mpesa_time = ?
        WHERE id = ?`,
      [d.receipt, d.phone, d.time, topupId],
    );
  },

  async markFailed(db: Db, topupId: number, reason: string): Promise<void> {
    await db.query(
      `UPDATE topups SET status = 'failed', failure_reason = ? WHERE id = ?`,
      [reason.slice(0, 255), topupId],
    );
  },
};
