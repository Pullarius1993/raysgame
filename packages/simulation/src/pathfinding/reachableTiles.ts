import { isPassable, orthogonalNeighborCoords, tileIndexOf } from "../mapGeneration/tileGrid.js";
import { tileCoordKey } from "../tileCoordKey.js";
import type { TileCoord } from "../types/ids.js";
import type { TacticalMap } from "../types/tile.js";

/**
 * BFS over passable, unoccupied tiles up to `maxDistance` steps (4-direction movement, matching
 * docs/FULL-DESIGN-SPEC.md's locked grid rule). `blockedCoords` should contain every occupied tile
 * except the mover's own starting position.
 */
export function reachableTiles(
  map: TacticalMap,
  blockedCoords: ReadonlySet<string>,
  from: TileCoord,
  maxDistance: number,
): ReadonlySet<string> {
  const reachable = new Set<string>();
  let frontier: TileCoord[] = [from];
  const visited = new Set<string>([tileCoordKey(from)]);

  for (let step = 0; step < maxDistance && frontier.length > 0; step++) {
    const nextFrontier: TileCoord[] = [];
    for (const coord of frontier) {
      for (const neighbor of orthogonalNeighborCoords(coord, map.width, map.height)) {
        const key = tileCoordKey(neighbor);
        if (visited.has(key) || blockedCoords.has(key)) continue;
        const neighborTile = map.tiles[tileIndexOf(neighbor, map.width)];
        if (!neighborTile || !isPassable(neighborTile)) continue;
        visited.add(key);
        reachable.add(key);
        nextFrontier.push(neighbor);
      }
    }
    frontier = nextFrontier;
  }

  return reachable;
}
