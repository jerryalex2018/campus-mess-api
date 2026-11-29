import { Router } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { requireRole } from "../middleware/requireRole";
import * as walletCtl from "../controllers/wallet.controller";
import { topupsRouter } from "./topups.routes";

export const walletRouter = Router();

walletRouter.get(
  "/",
  requireAuth,
  requireRole("student"),
  walletCtl.getWalletHandler,
);
walletRouter.use("/topups", topupsRouter);
