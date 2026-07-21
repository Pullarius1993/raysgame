import type { TileCoord } from "./types/ids.js";

export function tileCoordKey(coord: TileCoord): string {
  return `${coord.x},${coord.y}`;
}

export function parseTileCoordKey(key: string): TileCoord {
  const [x, y] = key.split(",").map(Number);
  return { x: x as number, y: y as number };
}
