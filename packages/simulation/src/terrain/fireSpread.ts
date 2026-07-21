import { orthogonalNeighborCoords, tileIndexOf } from "../mapGeneration/tileGrid.js";
import type { TacticalMap, Tile } from "../types/tile.js";

/**
 * One round of deterministic environmental propagation: existing Fire tiles burn out to bare
 * ground, and any Flammable tile orthogonally adjacent to a (pre-burnout) Fire tile ignites. Pure
 * function of the current map — no rng, matches docs/FULL-DESIGN-SPEC.md §8.3's "fire can spread
 * through flammable terrain." Not yet wired into automatic per-round ticking (that lands with the
 * Enemy Phase/round-resolution slice); callers can invoke it directly for now.
 */
export function propagateFire(map: TacticalMap): TacticalMap {
  const fireIndices = map.tiles.reduce<number[]>((acc, tile, index) => {
    if (tile.feature.kind === "Fire") acc.push(index);
    return acc;
  }, []);

  const toIgnite = new Set<number>();
  for (const index of fireIndices) {
    const tile = map.tiles[index] as Tile;
    for (const neighborCoord of orthogonalNeighborCoords(tile.coord, map.width, map.height)) {
      const neighborIndex = tileIndexOf(neighborCoord, map.width);
      const neighborTile = map.tiles[neighborIndex] as Tile;
      if (neighborTile.feature.kind === "Flammable") toIgnite.add(neighborIndex);
    }
  }

  const tiles = map.tiles.map((tile, index) => {
    if (tile.feature.kind === "Fire") return { ...tile, feature: { kind: "None" } } as Tile;
    if (toIgnite.has(index)) return { ...tile, feature: { kind: "Fire" } } as Tile;
    return tile;
  });

  return { ...map, tiles };
}
