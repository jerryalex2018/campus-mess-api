import type { Request, Response } from "express";
import { redeemMeal } from "../../services/meal.service";

export async function redeemHandler(req: Request, res: Response) {
  res.set("Cache-Control", "no-store");
  const result = await redeemMeal({
    ...req.validated.body,
    staffId: req.user!.id,
  });
  res.status(201).json(result);
}
