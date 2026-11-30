import { pool } from "../src/config/db";
import { deliverPending, deliver } from "../src/services/notification.service";
import { notificationsRepo } from "../src/repositories/notifications.repo";
import { overdueSignupsJob } from "../src/jobs/overdue-signups.job";
import { env } from "../src/config/env";

const checks: Record<string, boolean> = {};
const stamp = String(Date.now()).slice(-7);

async function main() {
  // 1. A signup notification is delivered and marked sent.
  const [ins] = await pool.query<any>(
    `INSERT INTO admin_notifications (type, ref_id, payload) VALUES ('signup', 0, ?)`,
    [
      JSON.stringify({
        fullName: "Verify Signup",
        regNumber: `VFY${stamp}`,
        phone: "0712345678",
        email: `v${stamp}@test.ac.ke`,
      }),
    ],
  );
  const signupId: number = ins.insertId;

  const [[before]] = await pool.query<any[]>(
    "SELECT sent FROM admin_notifications WHERE id = ?",
    [signupId],
  );
  checks.startsUnsent = before.sent === 0;

  const result = await deliverPending(50);
  checks.batchSentSomething = result.sent >= 1;

  const [[after]] = await pool.query<any[]>(
    "SELECT sent, attempts FROM admin_notifications WHERE id = ?",
    [signupId],
  );
  checks.markedSentAfterDelivery = after.sent === 1;

  // 2. A failed send is counted, not lost. Simulated by pointing at a bad recipient via a broken row.
  const [bad] = await pool.query<any>(
    `INSERT INTO admin_notifications (type, ref_id, payload) VALUES ('topup', 999999999, ?)`,
    [
      JSON.stringify({
        receipt: "X",
        phone: "2547",
        transactionTime: "",
        amount: 0,
      }),
    ],
  );
  const badRow = await notificationsRepo.findById(bad.insertId);
  const delivered = badRow ? await deliver(badRow) : true;
  checks.failedSendReturnsFalse = delivered === false;

  const [[failed]] = await pool.query<any[]>(
    "SELECT sent, attempts FROM admin_notifications WHERE id = ?",
    [bad.insertId],
  );
  checks.failedSendCounted = failed.sent === 0 && failed.attempts === 1;

  // 3. Overdue job queues one alert per student, and not a second within the hour.
  const [[s]] = await pool.query<any[]>(
    `SELECT id FROM students WHERE status = 'approved' LIMIT 1`,
  );
  const [overdueStudent] = await pool.query<any>(
    `INSERT INTO students (national_id_enc, national_id_hash, reg_number, full_name, phone, email, password_hash, role, status, approval_due_at)
     VALUES ('x', ?, ?, 'Overdue Test', '0712345678', ?, 'x', 'student', 'pending', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 HOUR))`,
    [
      `hash${stamp}${Date.now()}`.padEnd(64, "0").slice(0, 64),
      `OVD${stamp}`,
      `ovd${stamp}@test.ac.ke`,
    ],
  );
  const overdueId: number = overdueStudent.insertId;

  await overdueSignupsJob();
  await overdueSignupsJob();
  const [[alerts]] = await pool.query<any[]>(
    `SELECT COUNT(*) AS n FROM admin_notifications WHERE type = 'overdue' AND ref_id = ?`,
    [overdueId],
  );
  checks.overdueQueuedOnce = Number(alerts.n) === 1;

  // 4. Cleanup: the test rows and the test student
  await pool.query("DELETE FROM admin_notifications WHERE id IN (?, ?)", [
    signupId,
    bad.insertId,
  ]);
  await pool.query(
    "DELETE FROM admin_notifications WHERE type = ? AND ref_id = ?",
    ["overdue", overdueId],
  );
  await pool.query("DELETE FROM students WHERE id = ?", [overdueId]);

  console.table(checks);
  await pool.end();

  const passed = Object.values(checks).every(Boolean);
  console.log(passed ? "S8 PASSED" : "S8 FAILED");
  process.exit(passed ? 0 : 1);
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
