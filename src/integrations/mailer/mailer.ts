import nodemailer from "nodemailer";
import { env } from "../../config/env";

const transport = nodemailer.createTransport({
  host: env.MAIL_HOST,
  port: env.MAIL_PORT,
  secure: env.MAIL_PORT === 465,
  auth: { user: env.MAIL_USER, pass: env.MAIL_PASSWORD },
  connectionTimeout: 10_000,
  socketTimeout: 15_000,
});

export async function sendMail(
  to: string,
  subject: string,
  text: string,
): Promise<void> {
  await transport.sendMail({ from: env.MAIL_FROM, to, subject, text });
}
