import { cache } from "../lib/cache";
import { menuRepo, type MenuRow } from "../repositories/menu.repo";
import type { AvailabilityLevel } from "../shared/availability";

export type MenuItemDto = {
  menuItemId: number;
  dishId:number;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  availability: AvailabilityLevel;
  availabilityUpdatedAt: string | null;
};

export type SessionDto = {
  key: string;
  label: string;
  startTime: string;
  endTime: string;
  items: MenuItemDto[];
};

export type MenuDto = { date: string; sessions: SessionDto[] };

const MENU_TTL_MS = 5 * 60_000;

// Exported so the availability service (S3) can clear the same key.
export const menuCacheKey = (date: string) => `menu:${date}`;

export function getMenuForDate(date: string): Promise<MenuDto> {
  return cache.wrap(menuCacheKey(date), MENU_TTL_MS, async () => {
    const rows = await menuRepo.findByDate(date);
    return { date, sessions: groupBySession(rows) };
  });
}

function groupBySession(rows: MenuRow[]): SessionDto[] {
  const sessions = new Map<string, SessionDto>();

  for (const r of rows) {
    if (!sessions.has(r.sessionKey)) {
      sessions.set(r.sessionKey, {
        key: r.sessionKey,
        label: r.sessionLabel,
        startTime: r.startTime.slice(0, 5),
        endTime: r.endTime.slice(0, 5),
        items: [],
      });
    }

    // Skip sessions with no dish today, and dishes marked inactive.
    if (r.menuItemId == null || r.dishId == null || r.name == null) continue;

    sessions.get(r.sessionKey)!.items.push({
      menuItemId: r.menuItemId,
      dishId: r.dishId,
      name: r.name,
      description: r.description,
      price: r.price ?? 0,
      imageUrl: r.imageUrl,
      availability: (r.availability ?? 100) as AvailabilityLevel,
      availabilityUpdatedAt: r.availabilityUpdatedAt?.toISOString() ?? null,
    });
  }

  return [...sessions.values()];
}
