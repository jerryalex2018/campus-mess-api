import type { Request, Response } from "express";
import { E } from "../../lib/errors";
import { uploadDishImage } from "../../services/dish.service";

export async function uploadDishImageHandler(req: Request, res: Response) {
  if (!req.file) throw E.imageRequired();
  const result = await uploadDishImage(req.validated.params.id, req.file);
  res.json(result);
}
