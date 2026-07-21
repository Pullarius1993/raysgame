import { tileIndexOf } from "../mapGeneration/tileGrid.js";
import type { TileCoord } from "../types/ids.js";
import type { TacticalMap } from "../types/tile.js";

/**
 * Bresenham's line between (exclusive) endpoints. Cover blocks LOS completely in the Milestone 1
 * prototype (docs/MILESTONE-01.md); only intermediate tiles are checked, not the source/target tile
 * itself, since an ability can legally target something standing on or behind a blocking tile.
 */
export function hasLineOfSight(map: TacticalMap, from: TileCoord, to: TileCoord): boolean {
  let x = from.x;
  let y = from.y;
  const dx = Math.abs(to.x - from.x);
  const dy = -Math.abs(to.y - from.y);
  const sx = from.x < to.x ? 1 : -1;
  const sy = from.y < to.y ? 1 : -1;
  let err = dx + dy;

  for (;;) {
    if (x === to.x && y === to.y) return true;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
    if (x === to.x && y === to.y) return true;

    const tile = map.tiles[tileIndexOf({ x, y }, map.width)];
    if (tile && (tile.terrain === "Wall" || tile.feature.kind === "Cover")) return false;
  }
}
