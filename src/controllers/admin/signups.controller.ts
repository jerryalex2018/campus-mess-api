import type { Request, Response } from "express";
import * as approval from "../../services/approval.service";

export async function listHandler(req: Request, res: Response) {
  const { status, limit } = req.validated.query;
  const items = await approval.listSignups(status, limit);
  res.json({ items });
}

export async function approveHandler(req: Request, res: Response) {
  const result = await approval.approve(req.validated.params.id, req.user!.id);
  res.json(result);
}

export async function rejectHandler(req: Request, res: Response) {
  const result = await approval.reject(
    req.validated.params.id,
    req.user!.id,
    req.validated.body.reason,
  );
  res.json(result);
}
