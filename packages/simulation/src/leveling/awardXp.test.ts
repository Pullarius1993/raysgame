import type { TraitDef } from "@tdc/schemas";
import { describe, expect, it } from "vitest";
import { createRngFromSeed } from "../rng/index.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";
import { awardXpToHero } from "./awardXp.js";

function trait(id: string): TraitDef {
  return {
    id,
    name: id,
    category: "Combat",
    sourceTags: [],
    baseWeight: 10,
    maxStacks: 1,
    requirements: [],
    exclusions: [],
    combatModifiers: [],
    grantedActions: [],
    resourceRules: [],
    weightInfluences: [],
    presentation: { description: id },
  };
}

function contentWithTraits(traits: readonly TraitDef[]): ContentBundle {
  return {
    traits,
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
}

function hero(overrides: Partial<Hero> = {}): Hero {
  return {
    id: "hero-1",
    archetypeId: "vanguard",
    position: { x: 0, y: 0 },
    maxHp: 10,
    currentHp: 10,
    actionsRemaining: 2,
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

describe("awardXpToHero", () => {
  it("accumulates xp without leveling up below the threshold", () => {
    const content = contentWithTraits([trait("a"), trait("b"), trait("c")]);
    const outcome = awardXpToHero(hero(), 25, content, createRngFromSeed("xp-seed-1"));
    expect(outcome.hero.xp).toBe(25);
    expect(outcome.hero.level).toBe(1);
    expect(outcome.events.some((e) => e.type === "HeroLeveledUp")).toBe(false);
    expect(outcome.events.some((e) => e.type === "XpAwarded")).toBe(true);
  });

  it("levels up and draws trait choices when xp crosses the threshold", () => {
    const content = contentWithTraits([trait("a"), trait("b"), trait("c"), trait("d")]);
    const outcome = awardXpToHero(hero({ xp: 90 }), 25, content, createRngFromSeed("xp-seed-2"));
    expect(outcome.hero.level).toBe(2);
    expect(outcome.hero.xp).toBe(15);
    expect(outcome.events.some((e) => e.type === "HeroLeveledUp")).toBe(true);
    expect(outcome.hero.pendingTraitOfferIds.length).toBeGreaterThan(0);
  });

  it("can level up multiple times from one large award", () => {
    const content = contentWithTraits([trait("a"), trait("b"), trait("c")]);
    const outcome = awardXpToHero(hero(), 250, content, createRngFromSeed("xp-seed-3"));
    expect(outcome.hero.level).toBe(3);
    expect(outcome.hero.xp).toBe(50);
    expect(outcome.events.filter((e) => e.type === "HeroLeveledUp")).toHaveLength(2);
  });

  it("does not set a trait offer when no traits are eligible", () => {
    const content = contentWithTraits([]);
    const outcome = awardXpToHero(hero({ xp: 90 }), 25, content, createRngFromSeed("xp-seed-4"));
    expect(outcome.hero.level).toBe(2);
    expect(outcome.hero.pendingTraitOfferIds).toEqual([]);
  });
});
