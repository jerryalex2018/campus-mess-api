import { z } from "zod";

export const signupSchema = z.object({
  nationalId: z
    .string()
    .trim()
    .regex(/^\d{6,9}$/, "National ID must be 6 to 9 digits"),
  regNumber: z.string().trim().toUpperCase().min(3).max(32),
  fullName: z.string().trim().min(3).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?254|0)[17]\d{8}$/, "Enter a valid Kenyan phone number"),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
});

export const loginSchema = z.object({
  regNumber: z.string().trim().toUpperCase(),
  password: z.string().min(1),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
