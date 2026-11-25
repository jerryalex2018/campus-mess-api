import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { E } from "../lib/errors";
import { encryptNationalId, hashNationalId } from "../lib/crypto";
import { withTransaction } from "../lib/transaction";
import { studentsRepo, type StudentRow } from "../repositories/students.repo";
import { notificationsRepo } from "../repositories/notifications.repo";
import type { LoginInput, SignupInput } from "../validators/auth.schema";

const APPROVAL_WINDOW_MS = 24 * 60 * 60 * 1000;

function toUserDto(s: StudentRow) {
  return {
    id: s.id,
    regNumber: s.reg_number,
    fullName: s.full_name,
    role: s.role,
    status: s.status,
  };
}

export async function signup(input: SignupInput) {
  const approvalDueAt = new Date(Date.now() + APPROVAL_WINDOW_MS);
  const passwordHash = await bcrypt.hash(input.password, 12);

  try {
    await withTransaction(async (conn) => {
      const studentId = await studentsRepo.insertPending(conn, {
        nationalIdEnc: encryptNationalId(input.nationalId),
        nationalIdHash: hashNationalId(input.nationalId),
        regNumber: input.regNumber,
        fullName: input.fullName,
        phone: input.phone,
        email: input.email,
        passwordHash,
        approvalDueAt,
      });

      // Admin notification. No national ID in the payload.
      await notificationsRepo.insert(conn, "signup", studentId, {
        fullName: input.fullName,
        regNumber: input.regNumber,
        phone: input.phone,
        email: input.email,
      });
    });
  } catch (err: any) {
    if (err?.code === "ER_DUP_ENTRY") {
      throw E.duplicate("National ID, registration number or email");
    }
    throw err;
  }

  return {
    status: "pending" as const,
    approvalDueAt: approvalDueAt.toISOString(),
  };
}

export async function login(input: LoginInput) {
  const student = await studentsRepo.findByRegNumber(input.regNumber);
  if (!student) throw E.invalidCredentials();

  const passwordOk = await bcrypt.compare(
    input.password,
    student.password_hash,
  );
  if (!passwordOk) throw E.invalidCredentials();

  if (student.status === "pending") throw E.accountPending();
  if (student.status === "rejected") throw E.accountRejected();

  const token = jwt.sign({ role: student.role }, env.JWT_SECRET, {
    subject: String(student.id),
    expiresIn: "7d",
  });

  return { token, user: toUserDto(student) };
}

export async function me(userId: number) {
  const student = await studentsRepo.findById(userId);
  if (!student) throw E.notFound("Account");
  return toUserDto(student);
}
