import type { RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import { pool } from "../config/db";

export interface DishRow extends RowDataPacket {
  id: number;
  name: string;
  active: number;
}

export interface DishWithImageRow extends RowDataPacket {
  id: number;
  name: string;
  active: number;
  image_url: string | null;
  image_key: string | null;
}

export interface SessionRow extends RowDataPacket {
  id: number;
  key: string;
}

export const dishesRepo = {
  async findActiveById(
    conn: PoolConnection,
    dishId: number,
  ): Promise<DishRow | null> {
    const [rows] = await conn.query<DishRow[]>(
      "SELECT id, name, active FROM dishes WHERE id = ?",
      [dishId],
    );
    return rows[0] ?? null;
  },

  async findSessionIdByKey(
    conn: PoolConnection,
    key: string,
  ): Promise<number | null> {
    const [rows] = await conn.query<SessionRow[]>(
      "SELECT id, `key` FROM meal_sessions WHERE `key` = ?",
      [key],
    );
    return rows[0]?.id ?? null;
  },

  async listAll(): Promise<DishRow[]> {
    const [rows] = await pool.query<DishRow[]>(
      "SELECT id, name, active FROM dishes ORDER BY name",
    );
    return rows;
  },

  async findWithImage(id: number): Promise<DishWithImageRow | null> {
    const [rows] = await pool.query<DishWithImageRow[]>(
      "SELECT id, name, active, image_url, image_key FROM dishes WHERE id = ?",
      [id],
    );
    return rows[0] ?? null;
  },

  async setImage(
    id: number,
    image: { url: string; key: string },
  ): Promise<void> {
    await pool.query(
      "UPDATE dishes SET image_url = ?, image_key = ? WHERE id = ?",
      [image.url, image.key, id],
    );
  },
};
