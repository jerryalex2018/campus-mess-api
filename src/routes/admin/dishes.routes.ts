import { Router } from "express";
import { validate } from "../../middleware/validate";
import { singleImage } from "../../middleware/upload";
import { dishIdParam } from "../../validators/dish.schema";
import * as dishes from "../../controllers/admin/dishes.controller";

export const dishesAdminRouter = Router();

// Params are validated before the file is read, so a bad id is rejected early.
dishesAdminRouter.post(
  "/:id/image",
  validate({ params: dishIdParam }),
  singleImage,
  dishes.uploadDishImageHandler,
);
