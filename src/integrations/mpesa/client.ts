import { env } from "../../config/env";
import { E } from "../../lib/errors";

const HOST =
  env.MPESA_ENV === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";

const CALLBACK_URL = `${env.MPESA_CALLBACK_BASE.replace(/\/+$/, "")}/api/mpesa/callback`;

let cachedToken: { value: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt - Date.now() > 60_000)
    return cachedToken.value;

  const basic = Buffer.from(
    `${env.MPESA_CONSUMER_KEY}:${env.MPESA_CONSUMER_SECRET}`,
  ).toString("base64");
  const res = await fetch(
    `${HOST}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: { Authorization: `Basic ${basic}` },
      signal: AbortSignal.timeout(10_000),
    },
  ).catch(() => null);
  const body: any = await res?.json().catch(() => null);

  if (!res?.ok || !body?.access_token) {
    console.error("M-Pesa auth failed", res?.status, body);
    throw E.paymentUnavailable();
  }

  cachedToken = {
    value: body.access_token,
    expiresAt: Date.now() + Number(body.expires_in ?? 3599) * 1000,
  };
  return body.access_token;
}

/** Daraja timestamps are yyyymmddhhmmss in Nairobi time. */
function nairobiTimestamp(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const part = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${part("year")}${part("month")}${part("day")}${part("hour")}${part("minute")}${part("second")}`;
}

/** Sends the STK prompt. Resolves with the CheckoutRequestID that the callback will carry. */
export async function stkPush(input: {
  phone: string;
  amount: number;
  reference: string;
}) {
  const timestamp = nairobiTimestamp();
  const password = Buffer.from(
    `${env.MPESA_SHORTCODE}${env.MPESA_PASSKEY}${timestamp}`,
  ).toString("base64");

  const res = await fetch(`${HOST}/mpesa/stkpush/v1/processrequest`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: env.MPESA_SHORTCODE,
      Password: password,
      Timestamp: timestamp,
      TransactionType: "CustomerPayBillOnline",
      Amount: input.amount,
      PartyA: input.phone,
      PartyB: env.MPESA_SHORTCODE,
      PhoneNumber: input.phone,
      CallBackURL: CALLBACK_URL,
      AccountReference: input.reference,
      TransactionDesc: "Mess wallet top-up",
    }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);

  const body: any = await res?.json().catch(() => null);

  if (!res?.ok || body?.ResponseCode !== "0" || !body?.CheckoutRequestID) {
    // Daraja's reason is logged, never shown to the student.
    console.error("STK push rejected", res?.status, body);
    throw E.paymentUnavailable();
  }

  return { checkoutRequestId: body.CheckoutRequestID as string };
}
