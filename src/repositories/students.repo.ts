import type { PoolConnection } from "mysql2/promise";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { pool } from "../config/db";

export type Role = "student" | "staff" | "admin";
export type Status = "pending" | "approved" | "rejected";

export interface StudentRow extends RowDataPacket {
  id: number;
  reg_number: string;
  full_name: string;
  email: string;
  phone: string;
  password_hash: string;
  role: Role;
  status: Status;
  approval_due_at: Date | null;
  rejection_reason: string | null;
  created_at: Date;
  national_id_enc?: string;
  overdue?: number;
}

const COLUMNS = `id, reg_number, full_name, email, phone, password_hash, role, status,
                 approval_due_at, rejection_reason, created_at`;

export const studentsRepo = {
  async findByRegNumber(regNumber: string): Promise<StudentRow | null> {
    const [rows] = await pool.query<StudentRow[]>(
      `SELECT ${COLUMNS} FROM students WHERE reg_number = ?`,
      [regNumber],
    );
    return rows[0] ?? null;
  },

  async findById(id: number): Promise<StudentRow | null> {
    const [rows] = await pool.query<StudentRow[]>(
      `SELECT ${COLUMNS} FROM students WHERE id = ?`,
      [id],
    );
    return rows[0] ?? null;
  },

  async insertPending(
    conn: PoolConnection,
    d: {
      nationalIdEnc: string;
      nationalIdHash: string;
      regNumber: string;
      fullName: string;
      phone: string;
      email: string;
      passwordHash: string;
      approvalDueAt: Date;
    },
  ): Promise<number> {
    const [res] = await conn.query<ResultSetHeader>(
      `INSERT INTO students
         (national_id_enc, national_id_hash, reg_number, full_name, phone, email,
          password_hash, role, status, approval_due_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'student', 'pending', ?)`,
      [
        d.nationalIdEnc,
        d.nationalIdHash,
        d.regNumber,
        d.fullName,
        d.phone,
        d.email,
        d.passwordHash,
        d.approvalDueAt,
      ],
    );
    return res.insertId;
  },

  async listByStatus(status: Status, limit: number): Promise<StudentRow[]> {
    const [rows] = await pool.query<StudentRow[]>(
      `SELECT id, reg_number, full_name, email, phone, national_id_enc, status,
              approval_due_at, created_at,
              (approval_due_at < UTC_TIMESTAMP()) AS overdue
         FROM students
        WHERE role = 'student' AND status = ?
        ORDER BY approval_due_at ASC
        LIMIT ?`,
      [status, limit],
    );
    return rows;
  },

  async lockForUpdate(
    conn: PoolConnection,
    id: number,
  ): Promise<StudentRow | null> {
    const [rows] = await conn.query<StudentRow[]>(
      `SELECT id, role, status FROM students WHERE id = ? FOR UPDATE`,
      [id],
    );
    return rows[0] ?? null;
  },

  async setDecision(
    conn: PoolConnection,
    id: number,
    status: "approved" | "rejected",
    adminId: number,
    reason: string | null,
  ): Promise<void> {
    await conn.query(
      `UPDATE students
          SET status = ?, approved_by = ?, approved_at = UTC_TIMESTAMP(), rejection_reason = ?
        WHERE id = ?`,
      [status, adminId, reason, id],
    );
  },
};
