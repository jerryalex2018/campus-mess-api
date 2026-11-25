import type { PoolConnection } from "mysql2/promise";

export const approvalsRepo = {
  async log(
    conn: PoolConnection,
    d: {
      studentId: number;
      adminId: number;
      action: "approve" | "reject";
      reason: string | null;
    },
  ): Promise<void> {
    await conn.query(
      `INSERT INTO approval_actions (student_id, admin_id, action, reason) VALUES (?, ?, ?, ?)`,
      [d.studentId, d.adminId, d.action, d.reason],
    );
  },
};
