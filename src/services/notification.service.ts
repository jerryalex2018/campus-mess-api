import { pool } from "../config/db";
import { env } from "../config/env";
import { decryptNationalId } from "../lib/crypto";
import { sendMail } from "../integrations/mailer/mailer";
import { adminSignupEmail } from "../integrations/mailer/templates/admin-signup";
import { adminTopupEmail } from "../integrations/mailer/templates/admin-topup";
import { adminOverdueEmail } from "../integrations/mailer/templates/admin-overdue";
import {
  notificationsRepo,
  type NotificationRow,
} from "../repositories/notifications.repo";

type TopupPayload = { topupId: number; studentId: number };
type SignupPayload = {
  fullName: string;
  regNumber: string;
  phone: string;
  email: string;
};

/** Builds the email for one notification, reading personal data from the database at send time. */
async function buildEmail(row: NotificationRow) {
  if (row.type === "signup") {
    const p = JSON.parse(row.payload) as SignupPayload;
    return adminSignupEmail(p);
  }

  if (row.type === "overdue") {
    const [[s]] = await pool.query<any[]>(
      "SELECT full_name, reg_number, created_at FROM students WHERE id = ?",
      [row.ref_id],
    );
    return adminOverdueEmail({
      fullName: s.full_name,
      regNumber: s.reg_number,
      createdAt: new Date(s.created_at).toISOString(),
    });
  }

  // topup: the ledger row and the student record hold the full details.
  const p = JSON.parse(row.payload) as {
    receipt: string;
    phone: string;
    transactionTime: string;
    amount: number;
  };
  const [[t]] = await pool.query<any[]>(
    `SELECT s.full_name, s.reg_number, s.national_id_enc, t.created_at
       FROM topups tp
       JOIN students s ON s.id = tp.student_id
       JOIN wallet_transactions t ON t.ref = CONCAT('topup:', tp.id)
      WHERE tp.id = ?`,
    [row.ref_id],
  );

  return adminTopupEmail({
    fullName: t.full_name,
    regNumber: t.reg_number,
    nationalId: decryptNationalId(t.national_id_enc),
    receipt: p.receipt,
    phone: p.phone,
    transactionTime: p.transactionTime,
    amount: p.amount,
    date: new Date(t.created_at).toISOString().slice(0, 10),
  });
}

/** Sends one notification. Returns true when the email was accepted by the mail server. */
export async function deliver(row: NotificationRow): Promise<boolean> {
  try {
    const email = await buildEmail(row);
    await sendMail(env.ADMIN_EMAIL, email.subject, email.text);
    await notificationsRepo.markSent(row.id);
    return true;
  } catch (err) {
    // Log the type and id only. Never the content, which can hold personal data.
    console.error("Notification delivery failed", {
      id: row.id,
      type: row.type,
    });
    await notificationsRepo.markAttemptFailed(row.id);
    return false;
  }
}

/** Sends everything waiting. Used by the retry job and by the verify script. */
export async function deliverPending(
  limit = 25,
): Promise<{ sent: number; failed: number }> {
  const rows = await notificationsRepo.pendingBatch(limit);
  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    (await deliver(row)) ? sent++ : failed++;
  }
  return { sent, failed };
}
