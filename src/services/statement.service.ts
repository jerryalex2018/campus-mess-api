import { pool } from "../config/db";
import { decodeCursor, encodeCursor } from "../lib/cursor";
import { E } from "../lib/errors";
import {
  statementsRepo,
  type StatementRow,
} from "../repositories/statements.repo";

export type StatementEntry = {
  id: number;
  kind: "meal" | "topup";
  type: "credit" | "debit";
  amount: number;
  balanceAfter: number;
  createdAt: string;
  description: string;
  sessionLabel: string | null;
};

export async function listStatements(
  studentId: number,
  limit: number,
  rawCursor?: string,
) {
  let after: { t: string; id: number } | null = null;
  if (rawCursor) {
    after = decodeCursor(rawCursor);
    if (!after) throw E.invalidCursor();
  }

  const rows = await statementsRepo.page(studentId, limit, after);
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;

  const enriched = await enrich(page);

  const last = page[page.length - 1];
  const nextCursor =
    hasMore && last
      ? encodeCursor({
          t: last.created_at.toISOString().slice(0, 19).replace("T", " "),
          id: last.id,
        })
      : null;

  return { items: enriched, nextCursor };
}

/** Adds a description and session label to each row, with at most two extra queries per page. */
async function enrich(rows: StatementRow[]): Promise<StatementEntry[]> {
  const mealIds = rows
    .filter((r) => r.ref.startsWith("meal:"))
    .map((r) => Number(r.ref.slice(5)));

  const mealInfo = new Map<number, { sessionLabel: string; dishes: string }>();

  if (mealIds.length > 0) {
    const [meals] = await pool.query<any[]>(
      `SELECT m.id, ms.label AS sessionLabel,
              GROUP_CONCAT(CONCAT(mi.qty, '× ', d.name) ORDER BY d.name SEPARATOR ', ') AS dishes
         FROM meals m
         JOIN meal_sessions ms ON ms.id = m.session_id
         JOIN meal_items mi ON mi.meal_id = m.id
         JOIN dishes d ON d.id = mi.dish_id
        WHERE m.id IN (?)
        GROUP BY m.id, ms.label`,
      [mealIds],
    );
    for (const m of meals) {
      mealInfo.set(m.id, { sessionLabel: m.sessionLabel, dishes: m.dishes });
    }
  }

  return rows.map((r): StatementEntry => {
    const isMeal = r.ref.startsWith("meal:");
    const mealId = isMeal ? Number(r.ref.slice(5)) : null;
    const info = mealId != null ? mealInfo.get(mealId) : undefined;

    return {
      id: r.id,
      kind: isMeal ? "meal" : "topup",
      type: r.type,
      amount: r.amount,
      balanceAfter: r.balance_after,
      createdAt: r.created_at.toISOString(),
      description: isMeal ? (info?.dishes ?? "Meal") : "M-Pesa top-up",
      sessionLabel: info?.sessionLabel ?? null,
    };
  });
}
