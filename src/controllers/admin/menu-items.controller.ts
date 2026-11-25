import type { Request, Response } from "express";
import { setAvailability } from "../../services/availability.service";
import {
  addMenuItem,
  removeMenuItem,
  listDishes,
} from "../../services/menu-admin.service";

export async function listDishesHandler(_req: Request, res: Response) {
  res.json({ items: await listDishes() });
}

export async function createMenuItemHandler(req: Request, res: Response) {
  const result = await addMenuItem(req.validated.body);
  res.status(201).json(result);
}

export async function deleteMenuItemHandler(req: Request, res: Response) {
  res.json(await removeMenuItem(req.validated.params.id));
}

export async function updateAvailabilityHandler(req: Request, res: Response) {
  const result = await setAvailability(
    req.validated.params.id,
    req.validated.body.level,
    req.user!.id,
  );
  res.json(result);
}
