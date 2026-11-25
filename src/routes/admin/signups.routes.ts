import { Router } from "express";
import { validate } from "../../middleware/validate";
import {
  listSignupsQuery,
  idParam,
  rejectBody,
} from "../../validators/admin.schema";
import * as signups from "../../controllers/admin/signups.controller";

export const signupsAdminRouter = Router();

signupsAdminRouter.get(
  "/",
  validate({ query: listSignupsQuery }),
  signups.listHandler,
);
signupsAdminRouter.post(
  "/:id/approve",
  validate({ params: idParam }),
  signups.approveHandler,
);
signupsAdminRouter.post(
  "/:id/reject",
  validate({ params: idParam, body: rejectBody }),
  signups.rejectHandler,
);
