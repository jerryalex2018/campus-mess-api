import type { PoolConnection } from "mysql2/promise";

export const availabilityLogRepo = {
  async insert(
    conn: PoolConnection,
    d: {
      menuItemId: number;
      fromLevel: number;
      toLevel: number;
      adminId: number;
    },
  ): Promise<void> {
    await conn.query(
      `INSERT INTO availability_log (menu_item_id, from_level, to_level, admin_id)
       VALUES (?, ?, ?, ?)`,
      [d.menuItemId, d.fromLevel, d.toLevel, d.adminId],
    );
  },
};
