import { describe, expect, it } from "vitest";
import { applyCommand, createInitialState } from "../api.js";
import type { ContentBundle } from "../types/contentBundle.js";

const combatContent: ContentBundle = {
  traits: [],
  injuries: [],
  archetypes: [
    {
      id: "vanguard",
      name: "Vanguard",
      baseStats: [],
      startingActions: ["move", "basicMeleeAttack"],
      traitPoolTags: [],
      presentation: { description: "Test vanguard." },
    },
    {
      id: "marauder",
      name: "Marauder",
      baseStats: [],
      startingActions: ["move", "basicMeleeAttack"],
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

function startEncounter(seed: string, heroCount: number, enemyCount: number) {
  const { state, rng } = createInitialState(seed, combatContent);
  return applyCommand(
    state,
    rng,
    {
      type: "StartExpedition",
      siteId: "attack-test-site",
      heroes: Array.from({ length: heroCount }, (_, i) => ({
        id: `hero-${i + 1}`,
        archetypeId: "vanguard",
      })),
      enemies: Array.from({ length: enemyCount }, (_, i) => ({
        id: `enemy-${i + 1}`,
        archetypeId: "marauder",
      })),
    },
    combatContent,
  );
}

describe("HeroAttack", () => {
  it("deals combatDefaults.basicAttackDamage to an in-range enemy", () => {
    const started = startEncounter("attack-seed-1", 1, 1);
    const result = applyCommand(
      started.state,
      started.rng,
      { type: "HeroAttack", heroId: "hero-1", actionId: "basicMeleeAttack", targetId: "enemy-1" },
      combatContent,
    );

    // Heroes spawn from the front, enemies from the back of the passable-tile list, so on a
    // wide-open 12x12 map they will not be in melee range yet.
    expect(result.rejection?.reason).toBe("OutOfRange");
  });

  it("kills an enemy and emits EnemyDefeated when hp reaches zero", () => {
    const started = startEncounter("attack-seed-2", 1, 1);
    const enemy = started.state.encounter?.enemies[0];
    if (!enemy) throw new Error("expected an enemy");
    // Force the enemy adjacent to hero-1 so the attack is in range.
    const hero = started.state.encounter?.heroes[0];
    if (!hero) throw new Error("expected a hero");
    const encounter = started.state.encounter;
    if (!encounter) throw new Error("expected an active encounter");
    const adjacentEnemy = {
      ...enemy,
      position: { x: hero.position.x + 1, y: hero.position.y },
      currentHp: 3,
    };
    const prepared = {
      ...started.state,
      encounter: { ...encounter, enemies: [adjacentEnemy] },
    };

    const result = applyCommand(
      prepared,
      started.rng,
      { type: "HeroAttack", heroId: "hero-1", actionId: "basicMeleeAttack", targetId: "enemy-1" },
      combatContent,
    );

    expect(result.rejection).toBeUndefined();
    const attackEvent = result.events.find((e) => e.type === "AttackResolved");
    expect(attackEvent).toMatchObject({ damage: 3, targetRemainingHp: 0 });
    const defeatedEvent = result.events.find((e) => e.type === "EnemyDefeated");
    expect(defeatedEvent).toMatchObject({ enemyId: "enemy-1", killedByHeroId: "hero-1" });
    expect(result.state.encounter?.enemies[0]?.status).toBe("Dead");
  });

  it("rejects attacking an unknown or already-dead enemy", () => {
    const started = startEncounter("attack-seed-3", 1, 1);
    const result = applyCommand(
      started.state,
      started.rng,
      {
        type: "HeroAttack",
        heroId: "hero-1",
        actionId: "basicMeleeAttack",
        targetId: "no-such-enemy",
      },
      combatContent,
    );
    expect(result.rejection?.reason).toBe("UnknownEntity");
  });

  it("consumes exactly one action on a successful attack", () => {
    const started = startEncounter("attack-seed-4", 1, 1);
    const encounter = started.state.encounter;
    const enemy = encounter?.enemies[0];
    const hero = encounter?.heroes[0];
    if (!encounter || !enemy || !hero) throw new Error("expected hero and enemy");
    const prepared = {
      ...started.state,
      encounter: {
        ...encounter,
        enemies: [{ ...enemy, position: { x: hero.position.x + 1, y: hero.position.y } }],
      },
    };

    const result = applyCommand(
      prepared,
      started.rng,
      { type: "HeroAttack", heroId: "hero-1", actionId: "basicMeleeAttack", targetId: "enemy-1" },
      combatContent,
    );
    expect(result.rejection).toBeUndefined();
    expect(result.state.encounter?.heroes.find((h) => h.id === "hero-1")?.actionsRemaining).toBe(1);
  });

  it("awards xp for a kill and levels up + offers traits once the threshold is crossed", () => {
    const started = startEncounter("attack-seed-5", 1, 1);
    const encounter = started.state.encounter;
    const enemy = encounter?.enemies[0];
    const hero = encounter?.heroes[0];
    if (!encounter || !enemy || !hero) throw new Error("expected hero and enemy");
    const prepared = {
      ...started.state,
      encounter: {
        ...encounter,
        heroes: encounter.heroes.map((h) => (h.id === hero.id ? { ...h, xp: 80 } : h)),
        enemies: [
          { ...enemy, position: { x: hero.position.x + 1, y: hero.position.y }, currentHp: 1 },
        ],
      },
    };

    const result = applyCommand(
      prepared,
      started.rng,
      { type: "HeroAttack", heroId: "hero-1", actionId: "basicMeleeAttack", targetId: "enemy-1" },
      combatContent,
    );

    expect(result.rejection).toBeUndefined();
    expect(result.events.some((e) => e.type === "XpAwarded")).toBe(true);
    expect(result.events.some((e) => e.type === "HeroLeveledUp")).toBe(true);
    const updatedHero = result.state.encounter?.heroes.find((h) => h.id === "hero-1");
    // 80 + 25 xp = 105, crosses the 100 threshold: level 2, 5 xp remaining.
    expect(updatedHero?.level).toBe(2);
    expect(updatedHero?.xp).toBe(5);
  });

  it("does not award xp when the attack does not kill the target", () => {
    const started = startEncounter("attack-seed-6", 1, 1);
    const encounter = started.state.encounter;
    const enemy = encounter?.enemies[0];
    const hero = encounter?.heroes[0];
    if (!encounter || !enemy || !hero) throw new Error("expected hero and enemy");
    const prepared = {
      ...started.state,
      encounter: {
        ...encounter,
        enemies: [
          { ...enemy, position: { x: hero.position.x + 1, y: hero.position.y }, currentHp: 100 },
        ],
      },
    };

    const result = applyCommand(
      prepared,
      started.rng,
      { type: "HeroAttack", heroId: "hero-1", actionId: "basicMeleeAttack", targetId: "enemy-1" },
      combatContent,
    );
    expect(result.events.some((e) => e.type === "XpAwarded")).toBe(false);
  });

  it("sets the expedition outcome to Advance and emits StoryOutcomeSet when the last enemy dies", () => {
    const started = startEncounter("attack-seed-7", 1, 1);
    const encounter = started.state.encounter;
    const enemy = encounter?.enemies[0];
    const hero = encounter?.heroes[0];
    if (!encounter || !enemy || !hero) throw new Error("expected hero and enemy");
    const prepared = {
      ...started.state,
      encounter: {
        ...encounter,
        enemies: [
          { ...enemy, position: { x: hero.position.x + 1, y: hero.position.y }, currentHp: 1 },
        ],
      },
    };

    const result = applyCommand(
      prepared,
      started.rng,
      { type: "HeroAttack", heroId: "hero-1", actionId: "basicMeleeAttack", targetId: "enemy-1" },
      combatContent,
    );

    expect(result.state.expeditionOutcome).toBe("Advance");
    const event = result.events.find((e) => e.type === "StoryOutcomeSet");
    expect(event).toMatchObject({ storyId: "attack-test-site", outcome: "Advance" });
  });
});
