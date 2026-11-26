import type { Request, Response } from "express";
import * as wallet from "../services/wallet.service";

export async function getWalletHandler(req: Request, res: Response) {
  res.set("Cache-Control", "no-store");
  res.json(await wallet.getWallet(req.user!.id));
}
