import { z } from "zod";
import { AVAILABILITY_LEVELS } from "../shared/availability";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .refine(
    (v) => !Number.isNaN(Date.parse(v)),
    "Date is not a real calendar date",
  );

export const createMenuItemBody = z.object({
  date,
  sessionKey: z.enum(["morning", "lunch", "dinner"]),
  dishId: z.number().int().positive(),
});

export const menuItemParams = z.object({
  id: z.coerce.number().int().positive(),
});

export const availabilityBody = z.object({
  level: z
    .number()
    .int()
    .refine((v) => (AVAILABILITY_LEVELS as readonly number[]).includes(v), {
      message: "Level must be one of 100, 70, 50, 30, 20, 10, 0",
    }),
});
