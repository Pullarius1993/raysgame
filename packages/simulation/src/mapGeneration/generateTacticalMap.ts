import type { RngState } from "../rng/index.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { TacticalMap, Tile } from "../types/tile.js";
import { placeConnectivityGuardedFeature } from "./placement.js";
import { pickWithoutReplacement } from "./sampling.js";
import { orthogonalNeighborCoords, tileIndexOf } from "./tileGrid.js";

type MapGenerationConfig = ContentBundle["combatDefaults"]["mapGeneration"];

function buildBaseTiles(width: number, height: number): Tile[] {
  const tiles: Tile[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isBorder = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      tiles.push({
        coord: { x, y },
        terrain: isBorder ? "Wall" : "Floor",
        feature: { kind: "None" },
      });
    }
  }
  return tiles;
}

function floorPoolOf(tiles: readonly Tile[]): number[] {
  const pool: number[] = [];
  tiles.forEach((tile, index) => {
    if (tile.terrain === "Floor" && tile.feature.kind === "None") pool.push(index);
  });
  return pool;
}

/**
 * Deterministic tactical map generation: perimeter walls, connectivity-guarded interior walls and
 * cover objects, one flammable patch, and a handful of collapsing-floor tiles. Same rng + config
 * always produces the same tile grid (docs/MVP.md: same_seed_generates_same_map).
 */
export function generateTacticalMap(
  rng: RngState,
  config: MapGenerationConfig,
): { map: TacticalMap; rng: RngState } {
  const { width, height } = config;
  const tiles = buildBaseTiles(width, height);

  const interiorFloorCount = (width - 2) * (height - 2);
  const wallTargetCount = Math.round((interiorFloorCount * config.wallDensityBasisPoints) / 10000);

  const wallPass = placeConnectivityGuardedFeature({
    tiles,
    width,
    height,
    pool: floorPoolOf(tiles),
    rng,
    desiredCount: wallTargetCount,
    apply: (tile) => ({ ...tile, terrain: "Wall" }),
  });

  const coverPass = placeConnectivityGuardedFeature({
    tiles,
    width,
    height,
    pool: wallPass.remainingPool,
    rng: wallPass.rng,
    desiredCount: config.coverObjectCount,
    apply: (tile) => ({ ...tile, feature: { kind: "Cover", destructible: true } }),
  });

  const flammableAnchorPick = pickWithoutReplacement(coverPass.rng, coverPass.remainingPool, 1);
  const flammablePatchIndices: number[] = [...flammableAnchorPick.picked];
  const anchorIndex = flammableAnchorPick.picked[0];
  if (anchorIndex !== undefined && config.flammablePatchSize > 1) {
    const anchorTile = tiles[anchorIndex] as Tile;
    for (const neighborCoord of orthogonalNeighborCoords(anchorTile.coord, width, height)) {
      if (flammablePatchIndices.length >= config.flammablePatchSize) break;
      const neighborIndex = tileIndexOf(neighborCoord, width);
      const neighborTile = tiles[neighborIndex] as Tile;
      if (neighborTile.terrain === "Floor" && neighborTile.feature.kind === "None") {
        flammablePatchIndices.push(neighborIndex);
      }
    }
  }
  for (const index of flammablePatchIndices) {
    tiles[index] = { ...(tiles[index] as Tile), feature: { kind: "Flammable" } };
  }
  const poolAfterFlammable = flammableAnchorPick.remainingPool.filter(
    (index) => !flammablePatchIndices.includes(index),
  );

  const collapsingFloorPick = pickWithoutReplacement(
    flammableAnchorPick.rng,
    poolAfterFlammable,
    config.collapsingFloorTileCount,
  );
  for (const index of collapsingFloorPick.picked) {
    tiles[index] = { ...(tiles[index] as Tile), feature: { kind: "CollapsingFloor" } };
  }

  return {
    map: { width, height, tiles },
    rng: collapsingFloorPick.rng,
  };
}
