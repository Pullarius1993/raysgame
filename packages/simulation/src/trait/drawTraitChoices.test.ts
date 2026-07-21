import type { TraitDef } from "@tdc/schemas";
import { describe, expect, it } from "vitest";
import { createRngFromSeed } from "../rng/index.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";
import { drawTraitChoices } from "./drawTraitChoices.js";

function trait(overrides: Partial<TraitDef> & { id: string }): TraitDef {
  return {
    name: overrides.id,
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
    presentation: { description: overrides.id },
    ...overrides,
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

describe("drawTraitChoices", () => {
  it("trait_draw_returns_three_distinct_eligible_traits", () => {
    const traits = [trait({ id: "a" }), trait({ id: "b" }), trait({ id: "c" }), trait({ id: "d" })];
    const content = contentWithTraits(traits);
    const { result } = drawTraitChoices(hero(), content, createRngFromSeed("draw-seed-1"));
    expect(result.kind).toBe("Drawn");
    if (result.kind === "Drawn") {
      expect(result.traitIds).toHaveLength(3);
      expect(new Set(result.traitIds).size).toBe(3);
      for (const id of result.traitIds) {
        expect(traits.some((t) => t.id === id)).toBe(true);
      }
    }
  });

  it("trait_draw_returns_all_when_pool_has_fewer_than_three", () => {
    const traits = [trait({ id: "a" }), trait({ id: "b" })];
    const content = contentWithTraits(traits);
    const { result } = drawTraitChoices(hero(), content, createRngFromSeed("draw-seed-2"));
    expect(result.kind).toBe("Drawn");
    if (result.kind === "Drawn") {
      expect([...result.traitIds].sort()).toEqual(["a", "b"]);
    }
  });

  it("trait_draw_returns_no_eligible_traits_when_pool_is_empty", () => {
    const content = contentWithTraits([]);
    const { result } = drawTraitChoices(hero(), content, createRngFromSeed("draw-seed-3"));
    expect(result.kind).toBe("NoEligibleTraits");
  });

  it("excludes a trait already held at maxStacks", () => {
    const traits = [trait({ id: "a", maxStacks: 1 }), trait({ id: "b" }), trait({ id: "c" })];
    const content = contentWithTraits(traits);
    const heldHero = hero({ traitIds: ["a"] });
    const { result } = drawTraitChoices(heldHero, content, createRngFromSeed("draw-seed-4"));
    expect(result.kind).toBe("Drawn");
    if (result.kind === "Drawn") {
      expect(result.traitIds).not.toContain("a");
    }
  });

  it("excludes a trait listed in another held trait's exclusions", () => {
    const traits = [trait({ id: "a" }), trait({ id: "b", exclusions: ["a"] }), trait({ id: "c" })];
    const content = contentWithTraits(traits);
    const heldHero = hero({ traitIds: ["a"] });
    const { result } = drawTraitChoices(heldHero, content, createRngFromSeed("draw-seed-5"));
    expect(result.kind).toBe("Drawn");
    if (result.kind === "Drawn") {
      expect(result.traitIds).not.toContain("b");
    }
  });

  it("only offers a trait whose requirements are satisfied by the hero's tags", () => {
    const traits = [
      trait({ id: "a", requirements: ["archetype:vanguard"] }),
      trait({ id: "b", requirements: ["archetype:marksman"] }),
    ];
    const content = contentWithTraits(traits);
    const { result } = drawTraitChoices(
      hero({ archetypeId: "vanguard" }),
      content,
      createRngFromSeed("draw-seed-6"),
    );
    expect(result.kind).toBe("Drawn");
    if (result.kind === "Drawn") {
      expect(result.traitIds).toEqual(["a"]);
    }
  });

  it("is deterministic for the same hero state and rng", () => {
    const traits = [
      trait({ id: "a" }),
      trait({ id: "b" }),
      trait({ id: "c" }),
      trait({ id: "d" }),
      trait({ id: "e" }),
    ];
    const content = contentWithTraits(traits);
    const a = drawTraitChoices(hero(), content, createRngFromSeed("determinism-seed"));
    const b = drawTraitChoices(hero(), content, createRngFromSeed("determinism-seed"));
    expect(a.result).toEqual(b.result);
  });

  it("weighted draw favors higher-weight traits over many trials", () => {
    const traits = [
      trait({ id: "heavy", baseWeight: 1000 }),
      trait({ id: "light-a", baseWeight: 1 }),
      trait({ id: "light-b", baseWeight: 1 }),
      trait({ id: "light-c", baseWeight: 1 }),
    ];
    const content = contentWithTraits(traits);
    let heavyCount = 0;
    for (let i = 0; i < 200; i++) {
      const { result } = drawTraitChoices(hero(), content, createRngFromSeed(`weight-seed-${i}`));
      if (result.kind === "Drawn" && result.traitIds.includes("heavy")) heavyCount++;
    }
    expect(heavyCount).toBeGreaterThan(150);
  });
});
