import type { PoolConnection } from "mysql2/promise";

export const notificationsRepo = {
  async insert(
    conn: PoolConnection,
    type: "signup" | "topup" | "overdue",
    refId: number,
    payload: Record<string, unknown>,
  ): Promise<void> {
    await conn.query(
      `INSERT INTO admin_notifications (type, ref_id, payload) VALUES (?, ?, ?)`,
      [type, refId, JSON.stringify(payload)],
    );
  },
};
