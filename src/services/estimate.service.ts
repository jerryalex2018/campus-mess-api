import { pool } from "../config/db";
import { nairobiToday } from "../lib/time";
import { getMenuForDate } from "./menu.service";

export type EstimateBody = {
  scope: "day" | "session" | "week";
  date: string;
  session?: "morning" | "lunch" | "dinner";
  dishIds: number[];
};

export async function estimate(input: EstimateBody) {
  const dates = expandDates(input.scope, input.date);

  // One menu read per date, cached by the menu service, so a week is at most seven cached reads.
  const menus = await Promise.all(dates.map((d) => getMenuForDate(d)));

  const picked = new Set(input.dishIds);
 const lines: Array<{
   date: string;
   session: string;
   dishId: number;
   name: string;
   price: number;
   availability: number;
 }> = [];

  menus.forEach((menu, i) => {
    for (const session of menu.sessions) {
      if (input.scope === "session" && session.key !== input.session) continue;
      for (const item of session.items) {
        if (picked.size > 0 && !picked.has(item.dishId)) continue;
       lines.push({
  date: dates[i],
  session: session.key,
  dishId: item.dishId,
  name: item.name,
  price: item.price,
  availability: item.availability,
});
      }
    }
  });

  const total = lines.reduce((sum, l) => sum + l.price, 0);

  return {
    scope: input.scope,
    dates,
    total,
    count: lines.length,
    lines,
    generatedFor: nairobiToday(),
  };
}

/** Day or session: the one date. Week: that date plus the next six. */
function expandDates(
  scope: "day" | "session" | "week",
  start: string,
): string[] {
  if (scope !== "week") return [start];
  const out: string[] = [];
  const base = new Date(`${start}T00:00:00Z`);
  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setUTCDate(base.getUTCDate() + i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}
