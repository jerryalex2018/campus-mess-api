import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { validate } from "../middleware/validate";
import { topupBody, topupIdParam } from "../validators/topup.schema";
import * as topups from "../controllers/topups.controller";

export const topupsRouter = Router();

topupsRouter.post(
  "/",
  requireAuth,
  requireRole("student"),
  validate({ body: topupBody }),
  topups.createTopupHandler,
);

topupsRouter.get(
  "/:id",
  requireAuth,
  requireRole("student"),
  validate({ params: topupIdParam }),
  topups.getTopupHandler,
);
