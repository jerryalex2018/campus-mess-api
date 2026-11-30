import { Router } from "express";
import { validate } from "../../middleware/validate";
import { redeemBody } from "../../validators/meal.schema";
import * as meals from "../../controllers/staff/meals.controller";

export const mealsStaffRouter = Router();

mealsStaffRouter.post(
  "/redeem",
  validate({ body: redeemBody }),
  meals.redeemHandler,
);
