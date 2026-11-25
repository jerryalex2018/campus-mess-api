import { z } from "zod";

export const menuQuery = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
    .refine(
      (v) => !Number.isNaN(Date.parse(v)),
      "Date is not a real calendar date",
    )
    .optional(),
});
