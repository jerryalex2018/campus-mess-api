import type { Request, Response } from "express";
import { E } from "../lib/errors";
import { createTopup, getTopupStatus } from "../services/topup.service";

const KEY_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

export async function createTopupHandler(req: Request, res: Response) {
  const key = req.header("Idempotency-Key");
  if (!key || !KEY_PATTERN.test(key)) throw E.idempotencyKeyRequired();

  const { amount, phone } = req.validated.body;
  const result = await createTopup(req.user!.id, amount, phone, key);
  res.status(202).json(result);
}

export async function getTopupHandler(req: Request, res: Response) {
  res.set("Cache-Control", "no-store");
  res.json(await getTopupStatus(req.user!.id, req.validated.params.id));
}
