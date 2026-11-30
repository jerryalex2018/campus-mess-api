import type { PoolConnection } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import { pool } from "../config/db";

export type NotificationType = "signup" | "topup" | "overdue";

export interface NotificationRow extends RowDataPacket {
  id: number;
  type: NotificationType;
  ref_id: number;
  payload: string;
  sent: number;
  attempts: number;
  created_at: Date;
}

export const notificationsRepo = {
  async insert(
    conn: PoolConnection | typeof pool,
    type: NotificationType,
    refId: number,
    payload: Record<string, unknown>,
  ): Promise<void> {
    await conn.query(
      `INSERT INTO admin_notifications (type, ref_id, payload) VALUES (?, ?, ?)`,
      [type, refId, JSON.stringify(payload)],
    );
  },

  /** Oldest first, only rows that still need sending and have not failed too often. */
  async pendingBatch(limit: number): Promise<NotificationRow[]> {
    const [rows] = await pool.query<NotificationRow[]>(
      `SELECT id, type, ref_id, payload, sent, attempts, created_at
         FROM admin_notifications
        WHERE sent = 0 AND attempts < 5
        ORDER BY created_at ASC
        LIMIT ?`,
      [limit],
    );
    return rows;
  },

  async markSent(id: number): Promise<void> {
    await pool.query("UPDATE admin_notifications SET sent = 1 WHERE id = ?", [
      id,
    ]);
  },

  async markAttemptFailed(id: number): Promise<void> {
    await pool.query(
      "UPDATE admin_notifications SET attempts = attempts + 1 WHERE id = ?",
      [id],
    );
  },

  async listForAdmin(limit: number): Promise<NotificationRow[]> {
    const [rows] = await pool.query<NotificationRow[]>(
      `SELECT id, type, ref_id, payload, sent, attempts, created_at
         FROM admin_notifications
        WHERE sent = 0 OR attempts > 0
        ORDER BY created_at DESC
        LIMIT ?`,
      [limit],
    );
    return rows;
  },

  async findById(id: number): Promise<NotificationRow | null> {
    const [rows] = await pool.query<NotificationRow[]>(
      `SELECT id, type, ref_id, payload, sent, attempts, created_at FROM admin_notifications WHERE id = ?`,
      [id],
    );
    return rows[0] ?? null;
  },

  async resetForRetry(id: number): Promise<void> {
    await pool.query(
      "UPDATE admin_notifications SET attempts = 0 WHERE id = ? AND sent = 0",
      [id],
    );
  },
};
