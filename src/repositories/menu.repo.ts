import type { RowDataPacket } from "mysql2";
import { pool } from "../config/db";

export interface MenuRow extends RowDataPacket {
  sessionKey: string;
  sessionLabel: string;
  startTime: string;
  endTime: string;
  menuItemId: number | null;
  availability: number | null;
  availabilityUpdatedAt: Date | null;
  name: string | null;
  description: string | null;
  price: number | null;
  imageUrl: string | null;
}

export const menuRepo = {
  async findByDate(date: string): Promise<MenuRow[]> {
    const [rows] = await pool.query<MenuRow[]>(
      `SELECT ms.\`key\` AS sessionKey,
              ms.label AS sessionLabel,
              ms.start_time AS startTime,
              ms.end_time AS endTime,
              mi.id AS menuItemId,
              mi.availability_level AS availability,
              mi.availability_updated_at AS availabilityUpdatedAt,
              d.name AS name,
              d.description AS description,
              d.price AS price,
              d.image_url AS imageUrl
         FROM meal_sessions ms
         LEFT JOIN menu_items mi ON mi.session_id = ms.id AND mi.date = ?
         LEFT JOIN dishes d ON d.id = mi.dish_id AND d.active = 1
        ORDER BY ms.start_time, d.name`,
      [date],
    );
    return rows;
  },
};
