import { withTransaction } from "../lib/transaction";
import { notificationsRepo } from "../repositories/notifications.repo";
import { topupsRepo } from "../repositories/topups.repo";
import { transactionsRepo } from "../repositories/transactions.repo";
import { walletsRepo } from "../repositories/wallets.repo";

export async function handleStkCallback(payload: any): Promise<void> {
  const cb = payload?.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) {
    console.warn("M-Pesa callback without CheckoutRequestID ignored");
    return;
  }

  await withTransaction(async (conn) => {
    const topup = await topupsRepo.lockByCheckoutId(conn, cb.CheckoutRequestID);
    if (!topup) {
      console.warn(
        "M-Pesa callback for unknown checkout",
        cb.CheckoutRequestID,
      );
      return;
    }

    // Already decided: this is a replay or a late duplicate. Do nothing.
    if (topup.status !== "pending") return;

    if (cb.ResultCode !== 0) {
      await topupsRepo.markFailed(
        conn,
        topup.id,
        String(cb.ResultDesc ?? "Payment was not completed"),
      );
      return;
    }

    const meta = Object.fromEntries(
      (cb.CallbackMetadata?.Item ?? []).map(
        (i: { Name: string; Value: unknown }) => [i.Name, i.Value],
      ),
    );

    if (Number(meta.Amount) !== topup.amount) {
      console.error("M-Pesa amount mismatch", {
        topupId: topup.id,
        expected: topup.amount,
        reported: meta.Amount,
      });
      await topupsRepo.markFailed(
        conn,
        topup.id,
        "The amount paid did not match the top-up",
      );
      return;
    }

    await topupsRepo.markSuccess(conn, topup.id, {
      receipt: String(meta.MpesaReceiptNumber),
      phone: String(meta.PhoneNumber),
      time: String(meta.TransactionDate),
    });

    const balanceAfter = await walletsRepo.credit(
      conn,
      topup.student_id,
      topup.amount,
    );

    await transactionsRepo.insert(conn, {
      studentId: topup.student_id,
      type: "credit",
      amount: topup.amount,
      balanceAfter,
      ref: `topup:${topup.id}`,
    });

    // Admin payload carries no national ID. The S8 email job assembles the rest from the database.
    await notificationsRepo.insert(conn, "topup", topup.id, {
      topupId: topup.id,
      studentId: topup.student_id,
      receipt: String(meta.MpesaReceiptNumber),
      phone: String(meta.PhoneNumber),
      amount: topup.amount,
      transactionTime: String(meta.TransactionDate),
    });
  });
}
