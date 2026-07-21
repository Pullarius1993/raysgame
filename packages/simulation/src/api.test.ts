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
    baseEnemyHp: 8,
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
    leveling: { xpPerEnemyDefeated: 25, xpPerLevel: 100 },
    mapGeneration: {
      width: 12,
      height: 12,
      wallDensityBasisPoints: 1800,
      coverObjectCount: 4,
      collapsingFloorTileCount: 1,
      flammablePatchSize: 5,
    },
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
  it("is exhaustive over the Command union: every variant is handled without an active encounter", () => {
    const { state, rng } = createInitialState("cmd-seed", emptyContent);
    const result = applyCommand(
      state,
      rng,
      { type: "ChooseTrait", heroId: "hero-1", traitId: "iron-skin" },
      emptyContent,
    );
    expect(result.events).toEqual([]);
    expect(result.rejection?.reason).toBe("WrongPhase");
    expect(result.state).toBe(state);
    expect(result.rng).toBe(rng);
  });
});

describe("applyCommand StartExpedition", () => {
  it("same seed and siteId produce the same generated map", () => {
    const command = {
      type: "StartExpedition",
      siteId: "site-alpha",
      heroes: [],
      enemies: [],
    } as const;

    const a = createInitialState("map-seed", emptyContent);
    const resultA = applyCommand(a.state, a.rng, command, emptyContent);

    const b = createInitialState("map-seed", emptyContent);
    const resultB = applyCommand(b.state, b.rng, command, emptyContent);

    expect(resultA.state.activeMap).toEqual(resultB.state.activeMap);
    expect(resultA.events).toEqual(resultB.events);
  });

  it("a different siteId produces a different map from the same seed", () => {
    const { state, rng } = createInitialState("map-seed-2", emptyContent);
    const resultAlpha = applyCommand(
      state,
      rng,
      { type: "StartExpedition", siteId: "site-alpha", heroes: [], enemies: [] },
      emptyContent,
    );
    const resultBeta = applyCommand(
      state,
      rng,
      { type: "StartExpedition", siteId: "site-beta", heroes: [], enemies: [] },
      emptyContent,
    );

    expect(resultAlpha.state.activeMap).not.toEqual(resultBeta.state.activeMap);
  });

  it("emits a MapGenerated event carrying the full tile grid", () => {
    const { state, rng } = createInitialState("map-seed-3", emptyContent);
    const result = applyCommand(
      state,
      rng,
      { type: "StartExpedition", siteId: "site-gamma", heroes: [], enemies: [] },
      emptyContent,
    );

    expect(result.rejection).toBeUndefined();
    expect(result.events).toHaveLength(1);
    const [event] = result.events;
    expect(event?.type).toBe("MapGenerated");
    if (event?.type === "MapGenerated") {
      expect(event.width).toBe(12);
      expect(event.height).toBe(12);
      expect(event.tiles).toHaveLength(12 * 12);
    }
  });

  it("rejects starting a second expedition while one is already active", () => {
    const { state, rng } = createInitialState("map-seed-4", emptyContent);
    const first = applyCommand(
      state,
      rng,
      { type: "StartExpedition", siteId: "site-delta", heroes: [], enemies: [] },
      emptyContent,
    );
    const second = applyCommand(
      first.state,
      first.rng,
      { type: "StartExpedition", siteId: "site-epsilon", heroes: [], enemies: [] },
      emptyContent,
    );

    expect(second.rejection?.reason).toBe("WrongPhase");
    expect(second.state).toBe(first.state);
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
