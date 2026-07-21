import type { TraitDef } from "@tdc/schemas";
import { describe, expect, it } from "vitest";
import type { Hero } from "../types/hero.js";
import { applyTraitToHero } from "./applyTrait.js";

const ironSkin: TraitDef = {
  id: "iron-skin",
  name: "Iron Skin",
  category: "Physical",
  sourceTags: [],
  baseWeight: 10,
  maxStacks: 1,
  requirements: [],
  exclusions: [],
  combatModifiers: [{ type: "defense", value: 2 }],
  grantedActions: [],
  resourceRules: [],
  weightInfluences: [],
  presentation: { description: "Toughened hide." },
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
    stats: { defense: 6 },
    injuryIds: [],
    traitIds: [],
    pendingTraitOfferIds: [],
    xp: 0,
    level: 1,
    ...overrides,
  };
}

describe("applyTraitToHero", () => {
  it("applies combatModifiers onto the stat bag and records the trait", () => {
    const updated = applyTraitToHero(hero(), ironSkin);
    expect(updated.stats.defense).toBe(8);
    expect(updated.traitIds).toEqual(["iron-skin"]);
  });

  it("accumulates across multiple traits", () => {
    const secondTrait: TraitDef = { ...ironSkin, id: "iron-skin-2" };
    const updated = applyTraitToHero(applyTraitToHero(hero(), ironSkin), secondTrait);
    expect(updated.stats.defense).toBe(10);
    expect(updated.traitIds).toEqual(["iron-skin", "iron-skin-2"]);
  });
});
