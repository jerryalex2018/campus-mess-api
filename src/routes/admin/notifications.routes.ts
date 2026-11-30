import { Router } from "express";
import { validate } from "../../middleware/validate";
import { idParam } from "../../validators/admin.schema";
import * as notifications from "../../controllers/admin/notifications.controller";

export const notificationsAdminRouter = Router();

notificationsAdminRouter.get("/", notifications.listNotificationsHandler);

notificationsAdminRouter.post(
  "/:id/retry",
  validate({ params: idParam }),
  notifications.retryNotificationHandler,
);
