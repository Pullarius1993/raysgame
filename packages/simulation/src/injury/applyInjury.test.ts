import type { InjuryDef } from "@tdc/schemas";
import { describe, expect, it } from "vitest";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";
import { applyInjuryToHero, isActionDisabledByInjury } from "./applyInjury.js";

const crushedArm: InjuryDef = {
  id: "crushed-left-arm",
  name: "Crushed Left Arm",
  severity: "Major",
  bodySlot: "leftArm",
  permanent: true,
  deathSaveModifier: -1,
  statModifiers: [{ stat: "power", delta: -2 }],
  disabledEquipmentSlots: ["leftArm"],
  disabledActions: ["preciseStrike"],
  grantedTraitPoolTags: ["injury:arm"],
  visualOverrides: [],
  recoveryOptions: ["fieldMedicine"],
  storyTags: ["maimed"],
};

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
    stats: { power: 8, defense: 6 },
    injuryIds: [],
    traitIds: [],
    pendingTraitOfferIds: [],
    xp: 0,
    level: 1,
    ...overrides,
  };
}

describe("applyInjuryToHero", () => {
  it("injury_definition_applies_expected_body_state", () => {
    const injured = applyInjuryToHero(hero(), crushedArm);
    expect(injured.stats.power).toBe(6);
    expect(injured.stats.defense).toBe(6);
    expect(injured.injuryIds).toEqual(["crushed-left-arm"]);
  });

  it("accumulates stat deltas across multiple injuries", () => {
    const secondInjury: InjuryDef = { ...crushedArm, id: "second-injury", bodySlot: "rightArm" };
    const injured = applyInjuryToHero(applyInjuryToHero(hero(), crushedArm), secondInjury);
    expect(injured.stats.power).toBe(4);
    expect(injured.injuryIds).toEqual(["crushed-left-arm", "second-injury"]);
  });

  it("creates a stat entry from zero if the hero had no prior value for it", () => {
    const injured = applyInjuryToHero(hero({ stats: {} }), crushedArm);
    expect(injured.stats.power).toBe(-2);
  });
});

describe("isActionDisabledByInjury", () => {
  const content: ContentBundle = {
    traits: [],
    injuries: [crushedArm],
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

  it("returns true when a carried injury disables the action", () => {
    const injured = applyInjuryToHero(hero(), crushedArm);
    expect(isActionDisabledByInjury(injured, "preciseStrike", content)).toBe(true);
  });

  it("returns false for an action no carried injury disables", () => {
    const injured = applyInjuryToHero(hero(), crushedArm);
    expect(isActionDisabledByInjury(injured, "basicMeleeAttack", content)).toBe(false);
  });

  it("returns false for a hero with no injuries", () => {
    expect(isActionDisabledByInjury(hero(), "preciseStrike", content)).toBe(false);
  });
});
