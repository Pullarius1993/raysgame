import type { TileCoord } from "../types/ids.js";
import type { Tile } from "../types/tile.js";

export function tileIndexOf(coord: TileCoord, width: number): number {
  return coord.y * width + coord.x;
}

const ORTHOGONAL_DIRECTIONS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function orthogonalNeighborCoords(
  coord: TileCoord,
  width: number,
  height: number,
): readonly TileCoord[] {
  const neighbors: TileCoord[] = [];
  for (const [dx, dy] of ORTHOGONAL_DIRECTIONS) {
    const x = coord.x + dx;
    const y = coord.y + dy;
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    neighbors.push({ x, y });
  }
  return neighbors;
}

export function isPassable(tile: Tile): boolean {
  return tile.terrain === "Floor" && tile.feature.kind !== "Cover";
}

/** BFS reachability over every passable tile, 4-directional. Used to guard against ever generating an unreachable pocket. */
export function floorGraphIsConnected(
  tiles: readonly Tile[],
  width: number,
  height: number,
): boolean {
  const passableIndices = tiles.reduce<number[]>((acc, tile, index) => {
    if (isPassable(tile)) acc.push(index);
    return acc;
  }, []);
  if (passableIndices.length === 0) return true;

  const startIndex = passableIndices[0] as number;
  const visited = new Set<number>([startIndex]);
  const stack: number[] = [startIndex];

  while (stack.length > 0) {
    const currentIndex = stack.pop() as number;
    const currentTile = tiles[currentIndex] as Tile;
    for (const neighborCoord of orthogonalNeighborCoords(currentTile.coord, width, height)) {
      const neighborIndex = tileIndexOf(neighborCoord, width);
      const neighborTile = tiles[neighborIndex] as Tile;
      if (visited.has(neighborIndex) || !isPassable(neighborTile)) continue;
      visited.add(neighborIndex);
      stack.push(neighborIndex);
    }
  }

  return visited.size === passableIndices.length;
}
