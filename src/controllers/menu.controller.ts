import type { Request, Response } from "express";
import { getMenuForDate } from "../services/menu.service";
import { nairobiToday } from "../lib/time";

export async function getMenuHandler(req: Request, res: Response) {
  const date: string = req.validated.query?.date ?? nairobiToday();

  // Browsers must ask the server each time, so availability changes show up.
  // The server-side cache keeps the database load low.
  res.set("Cache-Control", "no-cache");
  res.json(await getMenuForDate(date));
}
