import { z } from "zod";

export const dishIdParam = z.object({
  id: z.coerce.number().int().positive(),
});
