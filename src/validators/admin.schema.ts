import { z } from "zod";

export const listSignupsQuery = z.object({
  status: z.enum(["pending", "approved", "rejected"]).default("pending"),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const idParam = z.object({
  id: z.coerce.number().int().positive(),
});

export const rejectBody = z.object({
  reason: z.string().trim().min(3).max(255),
});
