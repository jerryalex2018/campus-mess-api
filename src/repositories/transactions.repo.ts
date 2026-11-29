import type { PoolConnection } from "mysql2/promise";

export const transactionsRepo = {
  async insert(
    conn: PoolConnection,
    d: {
      studentId: number;
      type: "credit" | "debit";
      amount: number;
      balanceAfter: number;
      ref: string;
    },
  ): Promise<void> {
    // ref is unique in the table, so one payment can write at most one credit row.
    await conn.query(
      `INSERT INTO wallet_transactions (student_id, type, amount, balance_after, ref)
       VALUES (?, ?, ?, ?, ?)`,
      [d.studentId, d.type, d.amount, d.balanceAfter, d.ref],
    );
  },
};
