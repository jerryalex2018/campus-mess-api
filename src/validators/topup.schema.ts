import { z } from "zod";

export const topupBody = z.object({
  amount: z
    .number({ message: "Enter an amount in shillings" })
    .int("Amount must be whole shillings")
    .min(200, "The minimum top-up is KSh 200")
    .max(70000, "The maximum top-up is KSh 70,000"),
});

export const topupIdParam = z.object({
  id: z.coerce.number().int().positive(),
});
