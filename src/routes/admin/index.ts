import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth";
import { requireRole } from "../../middleware/requireRole";
import { signupsAdminRouter } from "./signups.routes";
import { menuItemsAdminRouter } from "./menu-items.routes";
import { dishesAdminRouter } from "./dishes.routes";
import { notificationsAdminRouter } from "./notifications.routes";

export const adminRouter = Router();

// Every admin route checks the role, not only the UI.
adminRouter.use(requireAuth, requireRole("admin"));
adminRouter.use("/signups", signupsAdminRouter);
adminRouter.use("/menu-items", menuItemsAdminRouter);
adminRouter.use("/dishes", dishesAdminRouter);
adminRouter.use("/notifications", notificationsAdminRouter);
