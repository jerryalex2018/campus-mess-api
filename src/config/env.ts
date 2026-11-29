import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  WEB_ORIGIN: z.string().url(),
  DB_HOST: z.string(),
  DB_PORT: z.coerce.number().default(3306),
  DB_USER: z.string(),
  DB_PASSWORD: z.string().default(""),
  DB_NAME: z.string(),
  JWT_SECRET: z.string().min(32),
  NATIONAL_ID_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, "NATIONAL_ID_KEY must be 64 hex characters"),
  ID_HASH_SECRET: z.string().min(32),
  COOKIE_SECURE: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  MPESA_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  MPESA_CONSUMER_KEY: z.string().min(1),
  MPESA_CONSUMER_SECRET: z.string().min(1),
  MPESA_SHORTCODE: z.string().min(1).default("174379"),
  MPESA_PASSKEY: z.string().min(1),
  MPESA_CALLBACK_BASE: z.string().url(),
  MPESA_TEST_PHONE: z.string().optional(),
});

export const env = schema.parse(process.env);
