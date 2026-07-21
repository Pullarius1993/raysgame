import type { InjuryDef } from "@tdc/schemas";
import { describe, expect, it } from "vitest";
import { createRngFromSeed } from "../rng/index.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";
import { applyInjuryToHero } from "./applyInjury.js";
import { pickInjuryForHero } from "./pickInjury.js";

function injuryWithSlot(id: string, bodySlot: string): InjuryDef {
  return {
    id,
    name: id,
    severity: "Minor",
    bodySlot,
    permanent: true,
    deathSaveModifier: 0,
    statModifiers: [],
    disabledEquipmentSlots: [],
    disabledActions: [],
    grantedTraitPoolTags: [],
    visualOverrides: [],
    recoveryOptions: [],
    storyTags: [],
  };
}

const twoInjuries = [injuryWithSlot("injury-a", "leftArm"), injuryWithSlot("injury-b", "rightArm")];

const content: ContentBundle = {
  traits: [],
  injuries: twoInjuries,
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

describe("pickInjuryForHero", () => {
  it("same rng and hero state always pick the same injury (deterministic)", () => {
    const a = pickInjuryForHero(hero(), content, createRngFromSeed("pick-seed"));
    const b = pickInjuryForHero(hero(), content, createRngFromSeed("pick-seed"));
    expect(a?.injury.id).toBe(b?.injury.id);
  });

  it("never picks a body slot the hero already carries an injury on, while an alternative exists", () => {
    const injuredHero = applyInjuryToHero(hero(), twoInjuries[0] as InjuryDef);
    for (let i = 0; i < 20; i++) {
      const picked = pickInjuryForHero(injuredHero, content, createRngFromSeed(`avoid-seed-${i}`));
      expect(picked?.injury.bodySlot).not.toBe("leftArm");
    }
  });

  it("falls back to the full pool once every body slot already has an injury", () => {
    const fullyInjuredHero = twoInjuries.reduce(
      (h, injury) => applyInjuryToHero(h, injury),
      hero(),
    );
    const picked = pickInjuryForHero(fullyInjuredHero, content, createRngFromSeed("fallback-seed"));
    expect(picked).toBeDefined();
    expect(twoInjuries.some((injury) => injury.id === picked?.injury.id)).toBe(true);
  });

  it("returns undefined when the content bundle has no injuries", () => {
    const emptyContent: ContentBundle = { ...content, injuries: [] };
    const picked = pickInjuryForHero(hero(), emptyContent, createRngFromSeed("empty-seed"));
    expect(picked).toBeUndefined();
  });
});
