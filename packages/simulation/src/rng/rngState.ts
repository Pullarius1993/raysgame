import { fnv1a32, fourWordsFromSeedMaterial } from "./hash.js";
import { xoshiro128ssNext } from "./xoshiro128.js";

export type RngState = {
  readonly algorithm: "xoshiro128**";
  readonly s0: number;
  readonly s1: number;
  readonly s2: number;
  readonly s3: number;
};

function stateFromWords(words: readonly [number, number, number, number]): RngState {
  return { algorithm: "xoshiro128**", s0: words[0], s1: words[1], s2: words[2], s3: words[3] };
}

/**
 * Root-seed-to-state algorithm is part of the persistence contract (docs/PRNG.md):
 * hash the string once with fnv1a32, then expand to four words with splitmix32.
 * Changing this requires a schema/version migration.
 */
export function createRngFromSeed(seed: string): RngState {
  const seedMaterial = fnv1a32(seed);
  return stateFromWords(fourWordsFromSeedMaterial(seedMaterial));
}

/**
 * Derives an independent named substream deterministically from the parent's
 * current state and the stream name, without advancing the parent. Callers
 * must thread each named stream's own returned state through subsequent draws
 * on that stream rather than re-forking the same name from a stale parent state.
 */
export function forkRng(parent: RngState, streamName: string): RngState {
  const material = fnv1a32(
    `${parent.algorithm}:${parent.s0}:${parent.s1}:${parent.s2}:${parent.s3}:${streamName}`,
  );
  return stateFromWords(fourWordsFromSeedMaterial(material));
}

export function nextUint32(state: RngState): { value: number; state: RngState } {
  const { value, words } = xoshiro128ssNext([state.s0, state.s1, state.s2, state.s3]);
  return { value, state: stateFromWords(words) };
}

/** Unbiased integer in [0, maxExclusive) via rejection sampling. */
export function nextInt(state: RngState, maxExclusive: number): { value: number; state: RngState } {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new RangeError(`maxExclusive must be a positive integer, received ${maxExclusive}`);
  }
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  let current = state;
  for (;;) {
    const draw = nextUint32(current);
    current = draw.state;
    if (draw.value < limit) {
      return { value: draw.value % maxExclusive, state: current };
    }
  }
}

export function serializeRngState(state: RngState): string {
  return JSON.stringify({
    algorithm: state.algorithm,
    s0: state.s0,
    s1: state.s1,
    s2: state.s2,
    s3: state.s3,
  });
}

export function deserializeRngState(payload: string): RngState {
  const parsed = JSON.parse(payload) as unknown;
  if (
    typeof parsed !== "object" ||
    parsed === null ||
    (parsed as { algorithm?: unknown }).algorithm !== "xoshiro128**"
  ) {
    throw new Error("Invalid serialized RngState payload");
  }
  const candidate = parsed as { s0: unknown; s1: unknown; s2: unknown; s3: unknown };
  for (const key of ["s0", "s1", "s2", "s3"] as const) {
    if (typeof candidate[key] !== "number" || !Number.isInteger(candidate[key])) {
      throw new Error(`Invalid serialized RngState payload: ${key} must be an integer`);
    }
  }
  return {
    algorithm: "xoshiro128**",
    s0: candidate.s0 as number,
    s1: candidate.s1 as number,
    s2: candidate.s2 as number,
    s3: candidate.s3 as number,
  };
}
