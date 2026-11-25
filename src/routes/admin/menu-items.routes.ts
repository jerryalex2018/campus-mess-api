import { Router } from "express";
import { validate } from "../../middleware/validate";
import {
  createMenuItemBody,
  menuItemParams,
  availabilityBody,
} from "../../validators/menu-admin.schema";
import * as menuItems from "../../controllers/admin/menu-items.controller";

export const menuItemsAdminRouter = Router();

menuItemsAdminRouter.get("/dishes", menuItems.listDishesHandler);

menuItemsAdminRouter.post(
  "/",
  validate({ body: createMenuItemBody }),
  menuItems.createMenuItemHandler,
);

menuItemsAdminRouter.delete(
  "/:id",
  validate({ params: menuItemParams }),
  menuItems.deleteMenuItemHandler,
);

menuItemsAdminRouter.patch(
  "/:id/availability",
  validate({ params: menuItemParams, body: availabilityBody }),
  menuItems.updateAvailabilityHandler,
);
