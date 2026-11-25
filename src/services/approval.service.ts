import { E } from "../lib/errors";
import { decryptNationalId } from "../lib/crypto";
import { withTransaction } from "../lib/transaction";
import { studentsRepo, type Status } from "../repositories/students.repo";
import { walletsRepo } from "../repositories/wallets.repo";
import { approvalsRepo } from "../repositories/approvals.repo";

export async function listSignups(status: Status, limit: number) {
  const rows = await studentsRepo.listByStatus(status, limit);
  return rows.map((r) => ({
    id: r.id,
    regNumber: r.reg_number,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone,
    // Admin-only endpoint. Never log this value.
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
  await withTransaction(async (conn) => {
    const student = await studentsRepo.lockForUpdate(conn, studentId);
    if (!student || student.role !== "student") throw E.notFound("Signup");
    if (student.status !== "pending") throw E.invalidState();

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
  });

  return { status: action === "approve" ? "approved" : "rejected" } as const;
}

export const approve = (studentId: number, adminId: number) =>
  decide(studentId, adminId, "approve", null);

export const reject = (studentId: number, adminId: number, reason: string) =>
  decide(studentId, adminId, "reject", reason);
