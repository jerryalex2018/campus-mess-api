import { E } from "../lib/errors";
import { decryptNationalId } from "../lib/crypto";
import { withTransaction } from "../lib/transaction";
import { studentsRepo, type Status } from "../repositories/students.repo";
import { walletsRepo } from "../repositories/wallets.repo";
import { approvalsRepo } from "../repositories/approvals.repo";
import {
  notifyStudentApproved,
  notifyStudentRejected,
} from "./student-mail.service";
import { pool } from "../config/db";

export async function listSignups(status: Status, limit: number) {
  const rows = await studentsRepo.listByStatus(status, limit);
  return rows.map((r) => ({
    id: r.id,
    regNumber: r.reg_number,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone,
    nationalId: r.national_id_enc ? decryptNationalId(r.national_id_enc) : null,
    status: r.status,
    approvalDueAt: r.approval_due_at ? r.approval_due_at.toISOString() : null,
    overdue: Boolean(r.overdue),
    createdAt: r.created_at.toISOString(),
  }));
}

async function decide(
  studentId: number,
  adminId: number,
  action: "approve" | "reject",
  reason: string | null,
) {
  const student = await withTransaction(async (conn) => {
    const row = await studentsRepo.lockForUpdate(conn, studentId);
    if (!row || row.role !== "student") throw E.notFound("Signup");
    if (row.status !== "pending") throw E.invalidState();

    await studentsRepo.setDecision(
      conn,
      studentId,
      action === "approve" ? "approved" : "rejected",
      adminId,
      reason,
    );

    if (action === "approve") {
      await walletsRepo.createZero(conn, studentId);
    }

    await approvalsRepo.log(conn, { studentId, adminId, action, reason });

    const [[full]] = await conn.query<any[]>(
      "SELECT full_name, email FROM students WHERE id = ?",
      [studentId],
    );
    return full as { full_name: string; email: string };
  });

  // Sent after the commit. A mail failure never undoes the decision.
  if (action === "approve") {
    await notifyStudentApproved(student.email, student.full_name);
  } else {
    await notifyStudentRejected(student.email, student.full_name, reason ?? "");
  }

  return { status: action === "approve" ? "approved" : "rejected" } as const;
}

export const approve = (studentId: number, adminId: number) =>
  decide(studentId, adminId, "approve", null);

export const reject = (studentId: number, adminId: number, reason: string) =>
  decide(studentId, adminId, "reject", reason);
