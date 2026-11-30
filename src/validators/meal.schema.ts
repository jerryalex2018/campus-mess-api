import { z } from "zod";

export const redeemBody = z.object({
  regNumber: z.string().trim().toUpperCase().min(3).max(32),
  sessionKey: z.enum(["morning", "lunch", "dinner"]),
  items: z
    .array(
      z.object({
        dishId: z.number().int().positive(),
        qty: z.number().int().min(1).max(10),
      }),
    )
    .min(1, "Choose at least one dish")
    .max(20)
    // The same dish twice would be split into two lines. Require one line per dish.
    .refine(
      (items) => new Set(items.map((i) => i.dishId)).size === items.length,
      {
        message: "List each dish once, with its quantity",
      },
    ),
});
