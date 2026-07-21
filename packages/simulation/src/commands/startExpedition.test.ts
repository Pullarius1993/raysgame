import { describe, expect, it } from "vitest";
import { applyCommand, createInitialState } from "../api.js";
import type { ContentBundle } from "../types/contentBundle.js";

const content: ContentBundle = {
  traits: [],
  injuries: [],
  archetypes: [
    {
      id: "vanguard",
      name: "Vanguard",
      baseStats: [],
      startingActions: ["move"],
      traitPoolTags: [],
      presentation: { description: "Test vanguard." },
    },
    {
      id: "marauder",
      name: "Marauder",
      baseStats: [],
      startingActions: ["move"],
      traitPoolTags: [],
      presentation: { description: "Test marauder." },
    },
  ],
  actions: [
    {
      id: "move",
      name: "Move",
      kind: "Move",
      actionPointCost: 1,
      range: 4,
      requiresLineOfSight: false,
      resourceCosts: [],
      effects: [],
    },
  ],
  resources: [],
  stats: [],
  bodySlots: [],
  combatDefaults: {
    grid: "Square",
    partySize: 4,
    actionsPerHero: 2,
    baseMoveTilesPerAction: 4,
    baseHeroHp: 10,
    baseEnemyHp: 6,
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
      wallDensityBasisPoints: 0,
      coverObjectCount: 0,
      collapsingFloorTileCount: 0,
      flammablePatchSize: 0,
    },
  },
};

describe("StartExpedition enemy spawning", () => {
  it("spawns enemies with baseEnemyHp and Active status, distinct from hero tiles", () => {
    const { state, rng } = createInitialState("spawn-seed-1", content);
    const result = applyCommand(
      state,
      rng,
      {
        type: "StartExpedition",
        siteId: "spawn-test-site",
        heroes: [
          { id: "hero-1", archetypeId: "vanguard" },
          { id: "hero-2", archetypeId: "vanguard" },
        ],
        enemies: [
          { id: "enemy-1", archetypeId: "marauder" },
          { id: "enemy-2", archetypeId: "marauder" },
        ],
      },
      content,
    );

    expect(result.rejection).toBeUndefined();
    const enemies = result.state.encounter?.enemies ?? [];
    expect(enemies).toHaveLength(2);
    for (const enemy of enemies) {
      expect(enemy.maxHp).toBe(6);
      expect(enemy.currentHp).toBe(6);
      expect(enemy.status).toBe("Active");
    }

    const heroPositions = new Set(
      (result.state.encounter?.heroes ?? []).map((h) => `${h.position.x},${h.position.y}`),
    );
    for (const enemy of enemies) {
      expect(heroPositions.has(`${enemy.position.x},${enemy.position.y}`)).toBe(false);
    }
  });

  it("rejects an unknown enemy archetypeId without generating a map", () => {
    const { state, rng } = createInitialState("spawn-seed-2", content);
    const result = applyCommand(
      state,
      rng,
      {
        type: "StartExpedition",
        siteId: "spawn-test-site-2",
        heroes: [{ id: "hero-1", archetypeId: "vanguard" }],
        enemies: [{ id: "enemy-1", archetypeId: "not-a-real-archetype" }],
      },
      content,
    );

    expect(result.rejection?.reason).toBe("UnknownEntity");
    expect(result.state.activeMap).toBeNull();
  });
});
