import { type RngState, nextInt } from "../rng/index.js";
import type { Tile } from "../types/tile.js";
import { floorGraphIsConnected } from "./tileGrid.js";

/**
 * Draws candidates without replacement from `pool` (mutating a local copy) and tentatively applies
 * `apply` to each; a placement is kept only if the floor graph stays fully connected afterward,
 * otherwise it's reverted. Guarantees the resulting map is always traversable regardless of how
 * many walls/cover objects are requested. Terminates once `desiredCount` placements succeed or the
 * pool is exhausted.
 */
export function placeConnectivityGuardedFeature(params: {
  readonly tiles: Tile[];
  readonly width: number;
  readonly height: number;
  readonly pool: readonly number[];
  readonly rng: RngState;
  readonly desiredCount: number;
  readonly apply: (tile: Tile) => Tile;
}): {
  readonly placedIndices: readonly number[];
  readonly remainingPool: readonly number[];
  readonly rng: RngState;
} {
  const { tiles, width, height, apply } = params;
  const pool = [...params.pool];
  let current = params.rng;
  const placedIndices: number[] = [];

  while (placedIndices.length < params.desiredCount && pool.length > 0) {
    const draw = nextInt(current, pool.length);
    current = draw.state;
    const [tileIndex] = pool.splice(draw.value, 1);
    if (tileIndex === undefined) break;

    const previous = tiles[tileIndex] as Tile;
    tiles[tileIndex] = apply(previous);

    if (floorGraphIsConnected(tiles, width, height)) {
      placedIndices.push(tileIndex);
    } else {
      tiles[tileIndex] = previous;
    }
  }

  return { placedIndices, remainingPool: pool, rng: current };
}
