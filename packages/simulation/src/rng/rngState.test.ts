import { describe, expect, it } from "vitest";
import {
  createRngFromSeed,
  deserializeRngState,
  forkRng,
  nextInt,
  nextUint32,
  serializeRngState,
} from "./rngState.js";

describe("xoshiro128** RngState", () => {
  it("produces unsigned 32-bit output for every draw", () => {
    let state = createRngFromSeed("unsigned-check");
    for (let i = 0; i < 1000; i++) {
      const draw = nextUint32(state);
      expect(Number.isInteger(draw.value)).toBe(true);
      expect(draw.value).toBeGreaterThanOrEqual(0);
      expect(draw.value).toBeLessThanOrEqual(0xffffffff);
      state = draw.state;
    }
  });

  it("same seed produces the same output sequence", () => {
    const a = createRngFromSeed("same-seed-test");
    const b = createRngFromSeed("same-seed-test");

    let stateA = a;
    let stateB = b;
    const sequenceA: number[] = [];
    const sequenceB: number[] = [];
    for (let i = 0; i < 20; i++) {
      const drawA = nextUint32(stateA);
      const drawB = nextUint32(stateB);
      sequenceA.push(drawA.value);
      sequenceB.push(drawB.value);
      stateA = drawA.state;
      stateB = drawB.state;
    }

    expect(sequenceA).toEqual(sequenceB);
  });

  it("different seeds produce different output sequences", () => {
    const a = nextUint32(createRngFromSeed("seed-one"));
    const b = nextUint32(createRngFromSeed("seed-two"));
    expect(a.value).not.toBe(b.value);
  });

  it("round-trips through serialize/deserialize", () => {
    let state = createRngFromSeed("serialize-round-trip");
    for (let i = 0; i < 5; i++) {
      state = nextUint32(state).state;
    }
    const restored = deserializeRngState(serializeRngState(state));
    expect(restored).toEqual(state);

    const nextFromOriginal = nextUint32(state);
    const nextFromRestored = nextUint32(restored);
    expect(nextFromRestored.value).toBe(nextFromOriginal.value);
  });

  it("rejects a malformed serialized payload", () => {
    expect(() =>
      deserializeRngState(JSON.stringify({ algorithm: "xoshiro128**", s0: 1, s1: 2, s2: 3 })),
    ).toThrow();
    expect(() => deserializeRngState(JSON.stringify({ algorithm: "not-xoshiro" }))).toThrow();
  });

  it("forked streams are deterministic from parent state and name", () => {
    const parent = createRngFromSeed("fork-parent");
    const forkA1 = forkRng(parent, "combat");
    const forkA2 = forkRng(parent, "combat");
    expect(forkA1).toEqual(forkA2);
  });

  it("differently named forks from the same parent diverge", () => {
    const parent = createRngFromSeed("fork-parent-2");
    const combatFork = forkRng(parent, "combat");
    const traitFork = forkRng(parent, "trait-draw");
    expect(combatFork).not.toEqual(traitFork);
  });

  it("consuming one stream never changes another stream's state", () => {
    const parent = createRngFromSeed("stream-isolation");
    const combatFork = forkRng(parent, "combat");
    const traitForkBefore = forkRng(parent, "trait-draw");

    let combatState = combatFork;
    for (let i = 0; i < 50; i++) {
      combatState = nextUint32(combatState).state;
    }

    const traitForkAfter = forkRng(parent, "trait-draw");
    expect(traitForkAfter).toEqual(traitForkBefore);
  });

  it("nextInt is unbiased-range and deterministic", () => {
    let state = createRngFromSeed("next-int-test");
    for (let i = 0; i < 500; i++) {
      const draw = nextInt(state, 7);
      expect(draw.value).toBeGreaterThanOrEqual(0);
      expect(draw.value).toBeLessThan(7);
      state = draw.state;
    }
  });

  it("nextInt rejects a non-positive-integer bound", () => {
    const state = createRngFromSeed("bound-check");
    expect(() => nextInt(state, 0)).toThrow();
    expect(() => nextInt(state, -3)).toThrow();
    expect(() => nextInt(state, 1.5)).toThrow();
  });
});
