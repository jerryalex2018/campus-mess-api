import type { Request, Response } from "express";
import { notificationsRepo } from "../../repositories/notifications.repo";
import { deliver } from "../../services/notification.service";
import { E } from "../../lib/errors";

export async function listNotificationsHandler(_req: Request, res: Response) {
  const rows = await notificationsRepo.listForAdmin(50);
  res.json({
    items: rows.map((r) => ({
      id: r.id,
      type: r.type,
      refId: r.ref_id,
      sent: Boolean(r.sent),
      attempts: r.attempts,
      createdAt: r.created_at.toISOString(),
    })),
  });
}

export async function retryNotificationHandler(req: Request, res: Response) {
  const id = req.validated.params.id;
  const row = await notificationsRepo.findById(id);
  if (!row) throw E.notificationNotFound();

  await notificationsRepo.resetForRetry(id);
  const fresh = await notificationsRepo.findById(id);
  const ok = fresh ? await deliver(fresh) : false;

  res.json({ sent: ok });
}
