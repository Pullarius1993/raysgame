import type { TileCoord } from "./types/ids.js";

export function tileCoordKey(coord: TileCoord): string {
  return `${coord.x},${coord.y}`;
}
