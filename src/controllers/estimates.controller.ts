import type { Request, Response } from "express";
import { estimate } from "../services/estimate.service";

export async function estimateHandler(req: Request, res: Response) {
  res.set("Cache-Control", "no-store");
  res.json(await estimate(req.validated.body));
}
