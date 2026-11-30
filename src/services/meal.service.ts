import { E } from "../lib/errors";
import { withTransaction } from "../lib/transaction";
import {
  isSessionOpen,
  sessionLabel,
  type SessionKey,
} from "../lib/session-window";
import { nairobiToday } from "../lib/time";
import { studentsRepo } from "../repositories/students.repo";
import { mealsRepo } from "../repositories/meals.repo";

export async function redeemMeal(input: {
  regNumber: string;
  sessionKey: SessionKey;
  items: Array<{ dishId: number; qty: number }>;
  staffId: number;
}) {
  if (!isSessionOpen(input.sessionKey))
    throw E.sessionClosed(sessionLabel(input.sessionKey));

  const student = await studentsRepo.findByRegNumber(input.regNumber);
  if (!student || student.role !== "student") throw E.notFound("Student");
  if (student.status !== "approved") throw E.studentNotApproved();

  const date = nairobiToday();
  const dishIds = input.items.map((i) => i.dishId);

  return withTransaction(async (conn) => {
    // Lock first. A second redemption for this student waits here until this one commits.
    const balance = await mealsRepo.lockWallet(conn, student.id);
    if (balance == null) throw E.notFound("Wallet");

    // Price from the server, for dishes on today's menu for this session only.
    const priced = await mealsRepo.priceDishesOnMenu(
      conn,
      date,
      input.sessionKey,
      dishIds,
    );

    const lines = input.items.map((req) => {
      const row = priced.find((p) => p.dishId === req.dishId);
      if (!row) throw E.dishNotOnMenu();
      if (row.availability === 0) throw E.dishSoldOut(row.name);
      return {
        dishId: row.dishId,
        qty: req.qty,
        unitPrice: row.price,
        lineTotal: row.price * req.qty,
      };
    });

    const total = lines.reduce((sum, l) => sum + l.lineTotal, 0);
    if (balance < total) throw E.insufficientBalance();

    const mealId = await mealsRepo.insertMeal(conn, {
      studentId: student.id,
      sessionKey: input.sessionKey,
      staffId: input.staffId,
      total,
    });
    await mealsRepo.insertItems(conn, mealId, lines);

    const balanceAfter = balance - total;
    await mealsRepo.setBalance(conn, student.id, balanceAfter);
    await mealsRepo.insertDebit(conn, {
      studentId: student.id,
      amount: total,
      balanceAfter,
      mealId,
    });

    return {
      mealId,
      total,
      balanceAfter,
      studentName: student.full_name,
      items: lines.map((l) => ({
        dishId: l.dishId,
        qty: l.qty,
        unitPrice: l.unitPrice,
      })),
    };
  });
}
