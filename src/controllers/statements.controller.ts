import type { Request, Response } from "express";
import { listStatements } from "../services/statement.service";

export async function listStatementsHandler(req: Request, res: Response) {
  const { limit, cursor } = req.validated.query;
  res.set("Cache-Control", "no-store");
  res.json(await listStatements(req.user!.id, limit, cursor));
}
