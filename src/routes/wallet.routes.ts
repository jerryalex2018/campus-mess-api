import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import * as walletCtl from "../controllers/wallet.controller";

export const walletRouter = Router();

walletRouter.get(
  "/",
  requireAuth,
  requireRole("student"),
  walletCtl.getWalletHandler,
);
