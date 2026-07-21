import { type RngState, nextInt } from "../rng/index.js";

/** Deterministic sampling without replacement, no side effects on the tile grid. */
export function pickWithoutReplacement(
  rng: RngState,
  pool: readonly number[],
  count: number,
): {
  readonly picked: readonly number[];
  readonly remainingPool: readonly number[];
  readonly rng: RngState;
} {
  const remaining = [...pool];
  let current = rng;
  const picked: number[] = [];

  while (picked.length < count && remaining.length > 0) {
    const draw = nextInt(current, remaining.length);
    current = draw.state;
    const [tileIndex] = remaining.splice(draw.value, 1);
    if (tileIndex === undefined) break;
    picked.push(tileIndex);
  }

  return { picked, remainingPool: remaining, rng: current };
}
