import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import { validate } from "../middleware/validate";
import { statementsQuery } from "../validators/statements.schema";
import * as statements from "../controllers/statements.controller";

export const statementsRouter = Router();

statementsRouter.get(
  "/",
  requireAuth,
  requireRole("student"),
  validate({ query: statementsQuery }),
  statements.listStatementsHandler,
);
