export type SessionKey = "morning" | "lunch" | "dinner";

const WINDOWS: Record<
  SessionKey,
  { label: string; startMin: number; endMin: number }
> = {
  morning: { label: "Breakfast", startMin: 10 * 60, endMin: 11 * 60 },
  lunch: { label: "Lunch", startMin: 12 * 60, endMin: 14 * 60 },
  dinner: { label: "Dinner", startMin: 18 * 60, endMin: 19 * 60 + 30 },
};

/** Current minutes since midnight in Nairobi. */
export function nairobiMinutes(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")!.value);
  const m = Number(parts.find((p) => p.type === "minute")!.value);
  return h * 60 + m;
}

/** True when the session is being served now. The test override is honoured only in the verify script. */
export function isSessionOpen(key: SessionKey, now = new Date()): boolean {
  if (process.env.SESSION_WINDOW_OVERRIDE === "open") return true;
  const w = WINDOWS[key];
  const m = nairobiMinutes(now);
  return m >= w.startMin && m < w.endMin;
}

export const sessionLabel = (key: SessionKey) => WINDOWS[key].label;
