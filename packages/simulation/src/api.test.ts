import { describe, expect, it } from "vitest";
import { applyCommand, createInitialState, deserializeState, serializeState } from "./api.js";
import type { ContentBundle } from "./types/contentBundle.js";

const emptyContent: ContentBundle = {
  traits: [],
  injuries: [],
  archetypes: [],
  actions: [],
  resources: [],
  stats: [],
  bodySlots: [],
  combatDefaults: {
    grid: "Square",
    partySize: 4,
    actionsPerHero: 2,
    baseMoveTilesPerAction: 4,
    baseHeroHp: 10,
    basicMeleeRangeTiles: 1,
    basicRangedRangeTiles: 6,
    basicAttackDamage: 3,
    coverBlocksLineOfSight: true,
    deathSave: {
      successThreshold: 10,
      successesToStabilize: 3,
      failuresToDie: 3,
      modifiers: {
        age50to64: -1,
        age65Plus: -2,
        perMajorInjury: -1,
        bleeding: -2,
        poisoned: -1,
        protectedByAlly: 1,
        medicalTrait: 2,
        highQualityAid: 2,
      },
      additionalDamageWhileDownedAutoFailures: 1,
    },
    traitDraw: { choiceCount: 3 },
  },
};

describe("createInitialState", () => {
  it("same seed produces the same rng state", () => {
    const a = createInitialState("fixed-seed", emptyContent);
    const b = createInitialState("fixed-seed", emptyContent);
    expect(a.rng).toEqual(b.rng);
    expect(a.state).toEqual(b.state);
  });
});

describe("applyCommand", () => {
  it("is exhaustive over the Command union and rejects as NotImplemented in the scaffold", () => {
    const { state, rng } = createInitialState("cmd-seed", emptyContent);
    const result = applyCommand(state, rng, { type: "EndHeroTeamPhase" }, emptyContent);
    expect(result.events).toEqual([]);
    expect(result.rejection?.reason).toBe("NotImplemented");
    expect(result.state).toBe(state);
    expect(result.rng).toBe(rng);
  });
});

describe("serializeState / deserializeState", () => {
  it("round-trips canonical state and rng exactly", () => {
    const { state, rng } = createInitialState("round-trip-seed", emptyContent);
    const payload = serializeState(state, rng);
    const restored = deserializeState(payload);
    expect(restored.state).toEqual(state);
    expect(restored.rng).toEqual(rng);
  });

  it("rejects a payload with the wrong schema version", () => {
    expect(() =>
      deserializeState(JSON.stringify({ schemaVersion: 2, state: {}, rng: {} })),
    ).toThrow();
  });
});
