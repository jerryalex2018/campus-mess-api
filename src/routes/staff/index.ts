import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth";
import { requireRole } from "../../middleware/requireRole";
import { mealsStaffRouter } from "./meals.routes";

export const staffRouter = Router();

staffRouter.use(requireAuth, requireRole("staff"));
staffRouter.use("/meals", mealsStaffRouter);
