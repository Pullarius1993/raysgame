import { tileIndexOf } from "../mapGeneration/tileGrid.js";
import type { TileCoord } from "../types/ids.js";
import type { TacticalMap, Tile } from "../types/tile.js";

export function withTileUpdated(
  map: TacticalMap,
  coord: TileCoord,
  updatedTile: Tile,
): TacticalMap {
  const index = tileIndexOf(coord, map.width);
  const tiles = map.tiles.slice();
  tiles[index] = updatedTile;
  return { ...map, tiles };
}

export function tileAt(map: TacticalMap, coord: TileCoord): Tile | undefined {
  return map.tiles[tileIndexOf(coord, map.width)];
}
