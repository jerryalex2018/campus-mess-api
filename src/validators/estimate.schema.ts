import { z } from "zod";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
  .refine(
    (v) => !Number.isNaN(Date.parse(v)),
    "Date is not a real calendar date",
  );

const sessionKey = z.enum(["morning", "lunch", "dinner"]);

export const estimateBody = z
  .object({
    scope: z.enum(["day", "session", "week"]),
    date,
    session: sessionKey.optional(),
    // Dish ids the student ticked. If empty, the estimate covers every dish on the menu.
    dishIds: z.array(z.number().int().positive()).max(100).default([]),
  })
  .superRefine((v, ctx) => {
    if (v.scope === "session" && !v.session) {
      ctx.addIssue({
        code: "custom",
        path: ["session"],
        message: "Choose a session for this estimate",
      });
    }
  });
