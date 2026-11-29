import type { Request, Response } from "express";
import { handleStkCallback } from "../services/payment-callback.service";

export async function stkCallbackHandler(req: Request, res: Response) {
  await handleStkCallback(req.body);
  res.json({ ResultCode: 0, ResultDesc: "Accepted" });
}
