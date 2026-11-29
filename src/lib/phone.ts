import { E } from "./errors";

/** Converts 07XXXXXXXX, 7XXXXXXXX, +2547XXXXXXXX or 2547XXXXXXXX to 2547XXXXXXXX. */
export function toMsisdn(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  throw E.invalidPhone();
}
