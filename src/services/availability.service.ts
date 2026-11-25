import type { RowDataPacket } from "mysql2";
import { E } from "../lib/errors";
import { cache } from "../lib/cache";
import { withTransaction } from "../lib/transaction";
import { availabilityLogRepo } from "../repositories/availability-log.repo";
import { menuCacheKey } from "./menu.service";
import type { AvailabilityLevel } from "../shared/availability";

interface MenuItemLock extends RowDataPacket {
  id: number;
  date: string;
  availability_level: number;
}

export async function setAvailability(
  menuItemId: number,
  level: AvailabilityLevel,
  adminId: number,
) {
  const result = await withTransaction(async (conn) => {
    const [[row]] = await conn.query<MenuItemLock[]>(
      `SELECT id, DATE_FORMAT(date, '%Y-%m-%d') AS date, availability_level
         FROM menu_items WHERE id = ? FOR UPDATE`,
      [menuItemId],
    );
    if (!row) throw E.notFoundMenuItem();

    if (row.availability_level === level) {
      return { changed: false, date: row.date, level };
    }

    await conn.query(
      `UPDATE menu_items
          SET availability_level = ?, availability_updated_at = NOW(), availability_updated_by = ?
        WHERE id = ?`,
      [level, adminId, menuItemId],
    );
    await availabilityLogRepo.insert(conn, {
      menuItemId,
      fromLevel: row.availability_level,
      toLevel: level,
      adminId,
    });

    return { changed: true, date: row.date, level };
  });

  // Clear only after the commit, so no reader can cache the old value after the clear.
  if (result.changed) cache.delete(menuCacheKey(result.date));

  return { level: result.level, changed: result.changed };
}
