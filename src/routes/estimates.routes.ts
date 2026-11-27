import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { validate } from "../middleware/validate";
import { estimateBody } from "../validators/estimate.schema";
import * as estimates from "../controllers/estimates.controller";

export const estimatesRouter = Router();

estimatesRouter.post(
  "/",
  requireAuth,
  requireRole("student"),
  validate({ body: estimateBody }),
  estimates.estimateHandler,
);
