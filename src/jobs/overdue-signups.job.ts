import { pool } from "../config/db";
import { notificationsRepo } from "../repositories/notifications.repo";

export async function overdueSignupsJob() {
  const [overdue] = await pool.query<any[]>(
    `SELECT s.id
       FROM students s
      WHERE s.status = 'pending'
        AND s.approval_due_at < UTC_TIMESTAMP()
        AND NOT EXISTS (
          SELECT 1 FROM admin_notifications n
           WHERE n.type = 'overdue' AND n.ref_id = s.id
             AND n.created_at > (UTC_TIMESTAMP() - INTERVAL 1 HOUR)
        )`,
  );

  for (const row of overdue) {
    await notificationsRepo.insert(pool, "overdue", row.id, {
      studentId: row.id,
    });
  }
}
