import { describe, expect, it } from "vitest";
import { createRngFromSeed } from "../rng/index.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { EncounterState } from "../types/encounter.js";
import type { Enemy } from "../types/enemy.js";
import type { Hero } from "../types/hero.js";
import type { TacticalMap, Tile } from "../types/tile.js";
import { resolveEnemyPhase } from "./resolveEnemyPhase.js";

function buildOpenMap(width: number, height: number): TacticalMap {
  const tiles: Tile[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      tiles.push({ coord: { x, y }, terrain: "Floor", feature: { kind: "None" } });
    }
  }
  return { width, height, tiles };
}

const content: ContentBundle = {
  traits: [],
  injuries: [],
  archetypes: [],
  actions: [
    {
      id: "basicMeleeAttack",
      name: "Basic Melee Attack",
      kind: "MeleeAttack",
      actionPointCost: 1,
      range: 1,
      requiresLineOfSight: true,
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

function hero(overrides: Partial<Hero>): Hero {
  return {
    id: "hero-1",
    archetypeId: "vanguard",
    position: { x: 5, y: 5 },
    maxHp: 10,
    currentHp: 10,
    actionsRemaining: 0,
    status: "Active",
    deathSaveSuccesses: 0,
    deathSaveFailures: 0,
    stats: {},
    injuryIds: [],
    traitIds: [],
    pendingTraitOfferIds: [],
    xp: 0,
    level: 1,
    ...overrides,
  };
}

function enemy(overrides: Partial<Enemy>): Enemy {
  return {
    id: "enemy-1",
    archetypeId: "marauder",
    position: { x: 0, y: 0 },
    maxHp: 6,
    currentHp: 6,
    status: "Active",
    ...overrides,
  };
}

const rng = createRngFromSeed("enemy-ai-test");

describe("resolveEnemyPhase", () => {
  it("attacks the nearest Active hero when in melee range and LOS", () => {
    const map = buildOpenMap(10, 10);
    const encounter: EncounterState = {
      phase: "HeroTeam",
      roundNumber: 1,
      siteId: "test-site",
      heroes: [hero({ position: { x: 5, y: 5 } })],
      enemies: [enemy({ position: { x: 5, y: 6 } })],
    };

    const result = resolveEnemyPhase(map, encounter, rng, content);

    const attackEvent = result.events.find((e) => e.type === "AttackResolved");
    expect(attackEvent).toMatchObject({
      attackerId: "enemy-1",
      targetId: "hero-1",
      damage: 3,
      targetRemainingHp: 7,
    });
    expect(result.heroes[0]?.currentHp).toBe(7);
    expect(result.enemies[0]?.position).toEqual({ x: 5, y: 6 });
  });

  it("moves toward the nearest Active hero when out of range", () => {
    const map = buildOpenMap(10, 10);
    const encounter: EncounterState = {
      phase: "HeroTeam",
      roundNumber: 1,
      siteId: "test-site",
      heroes: [hero({ position: { x: 8, y: 5 } })],
      enemies: [enemy({ position: { x: 0, y: 5 } })],
    };

    const result = resolveEnemyPhase(map, encounter, rng, content);

    expect(result.events.some((e) => e.type === "AttackResolved")).toBe(false);
    const moveEvent = result.events.find((e) => e.type === "EnemyMoved");
    expect(moveEvent).toBeDefined();
    const movedEnemy = result.enemies[0];
    if (!movedEnemy) throw new Error("expected an enemy");
    // Should have moved up to baseMoveTilesPerAction (4) tiles closer, not further.
    expect(movedEnemy.position.x).toBeGreaterThan(0);
    expect(movedEnemy.position.x).toBeLessThanOrEqual(4);
    expect(result.heroes[0]?.currentHp).toBe(10);
  });

  it("downs a hero whose hp reaches zero and emits HeroDowned", () => {
    const map = buildOpenMap(10, 10);
    const encounter: EncounterState = {
      phase: "HeroTeam",
      roundNumber: 1,
      siteId: "test-site",
      heroes: [hero({ position: { x: 5, y: 5 }, currentHp: 2 })],
      enemies: [enemy({ position: { x: 5, y: 6 } })],
    };

    const result = resolveEnemyPhase(map, encounter, rng, content);

    expect(result.heroes[0]?.currentHp).toBe(0);
    expect(result.heroes[0]?.status).toBe("Downed");
    expect(result.events.some((e) => e.type === "HeroDowned")).toBe(true);
  });

  it("does not target a Downed hero and stops if no Active hero remains", () => {
    const map = buildOpenMap(10, 10);
    const encounter: EncounterState = {
      phase: "HeroTeam",
      roundNumber: 1,
      siteId: "test-site",
      heroes: [hero({ position: { x: 5, y: 5 }, status: "Downed", currentHp: 0 })],
      enemies: [enemy({ position: { x: 5, y: 6 } })],
    };

    const result = resolveEnemyPhase(map, encounter, rng, content);

    expect(result.events).toEqual([]);
    expect(result.heroes[0]?.currentHp).toBe(0);
  });

  it("processes multiple enemies deterministically in sorted-id order", () => {
    const map = buildOpenMap(10, 10);
    const encounter: EncounterState = {
      phase: "HeroTeam",
      roundNumber: 1,
      siteId: "test-site",
      heroes: [hero({ position: { x: 5, y: 5 } })],
      enemies: [
        enemy({ id: "enemy-b", position: { x: 5, y: 6 } }),
        enemy({ id: "enemy-a", position: { x: 5, y: 4 } }),
      ],
    };

    const resultA = resolveEnemyPhase(map, encounter, rng, content);
    const resultB = resolveEnemyPhase(map, encounter, rng, content);
    expect(resultA).toEqual(resultB);
    // Both enemies are adjacent, so both attack; hero takes two hits of 3 damage.
    expect(resultA.heroes[0]?.currentHp).toBe(4);
  });

  it("does nothing and returns unchanged when there are no living enemies", () => {
    const map = buildOpenMap(10, 10);
    const encounter: EncounterState = {
      phase: "HeroTeam",
      roundNumber: 1,
      siteId: "test-site",
      heroes: [hero({})],
      enemies: [enemy({ status: "Dead" })],
    };

    const result = resolveEnemyPhase(map, encounter, rng, content);
    expect(result.events).toEqual([]);
    expect(result.heroes).toEqual(encounter.heroes);
    expect(result.enemies).toEqual(encounter.enemies);
  });
});
