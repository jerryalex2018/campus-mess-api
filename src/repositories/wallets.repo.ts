import type { PoolConnection } from "mysql2/promise";

export const walletsRepo = {
  async createZero(conn: PoolConnection, studentId: number): Promise<void> {
    await conn.query(
      "INSERT INTO wallets (student_id, balance) VALUES (?, 0)",
      [studentId],
    );
  },
};
