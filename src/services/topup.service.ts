import { E } from "../lib/errors";
import { stkPush } from "../integrations/mpesa/client";
import { toMsisdn } from "../lib/phone";
import { pool } from "../config/db";
import { studentsRepo } from "../repositories/students.repo";
import { topupsRepo, type TopupRow } from "../repositories/topups.repo";
import { walletsRepo } from "../repositories/wallets.repo";

function toDto(row: TopupRow) {
  return {
    topupId: row.id,
    status: row.status,
    amount: row.amount,
    checkoutRequestId: row.checkout_request_id,
    message:
      row.status === "pending"
        ? "Check your phone and enter your M-Pesa PIN."
        : row.status === "success"
          ? "Payment received."
          : "This top-up was not completed. Start a new one to try again.",
  };
}

export async function createTopup(
  studentId: number,
  amount: number,
  phoneInput: string | undefined,
  idempotencyKey: string,
) {
  const student = await studentsRepo.findById(studentId);
  if (!student || student.status !== "approved") throw E.notApproved();

  // Validated before any row is written, so a bad number leaves no trace.
  const msisdn = toMsisdn(phoneInput || student.phone);

  const existing = await topupsRepo.findByIdempotency(
    studentId,
    idempotencyKey,
  );
  if (existing) {
    // The same key must mean the same request: same amount and same phone.
    if (existing.amount !== amount || existing.phone !== msisdn)
      throw E.idempotencyConflict();
    return toDto(existing);
  }

  let topupId: number;
  try {
    topupId = await topupsRepo.insertPending({
      studentId,
      amount,
      idempotencyKey,
      phone: msisdn,
    });
  } catch (err: any) {
    if (err?.code === "ER_DUP_ENTRY") {
      const raced = await topupsRepo.findByIdempotency(
        studentId,
        idempotencyKey,
      );
      if (raced) return toDto(raced);
    }
    throw err;
  }

  try {
    const push = await stkPush({
      phone: msisdn,
      amount,
      reference: `TOPUP${topupId}`,
    });
    await topupsRepo.setCheckoutId(topupId, push.checkoutRequestId);

    return toDto({
      id: topupId,
      student_id: studentId,
      amount,
      phone: msisdn,
      status: "pending",
      checkout_request_id: push.checkoutRequestId,
      mpesa_receipt: null,
      failure_reason: null,
    } as TopupRow);
  } catch (err) {
    await topupsRepo.markFailed(
      pool,
      topupId,
      "The STK prompt could not be sent",
    );
    throw err;
  }
}

export async function getTopupStatus(studentId: number, topupId: number) {
  const row = await topupsRepo.findForStudent(studentId, topupId);
  if (!row) throw E.notFound("Top-up");

  return {
    topupId: row.id,
    status: row.status,
    amount: row.amount,
    failureReason: row.failure_reason,
    // Balance is only meaningful once the payment has been credited.
    balance:
      row.status === "success" ? await walletsRepo.balanceOf(studentId) : null,
  };
}
