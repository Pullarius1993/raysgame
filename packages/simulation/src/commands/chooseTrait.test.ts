import type { TraitDef } from "@tdc/schemas";
import { describe, expect, it } from "vitest";
import { applyCommand, createInitialState } from "../api.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { SimulationState } from "../types/simulationState.js";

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

const content: ContentBundle = {
  traits: [ironSkin],
  injuries: [],
  archetypes: [
    {
      id: "vanguard",
      name: "Vanguard",
      baseStats: [{ stat: "defense", value: 6 }],
      startingActions: ["move"],
      traitPoolTags: [],
      presentation: { description: "Test vanguard." },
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

function withPendingOffer(state: SimulationState): SimulationState {
  if (!state.encounter) throw new Error("expected an active encounter");
  return {
    ...state,
    encounter: {
      ...state.encounter,
      heroes: state.encounter.heroes.map((hero) => ({
        ...hero,
        pendingTraitOfferIds: ["iron-skin"],
      })),
    },
  };
}

describe("ChooseTrait", () => {
  it("applies the chosen trait, clears the offer, and emits TraitChosen", () => {
    const { state, rng } = createInitialState("choose-trait-seed", content);
    const started = applyCommand(
      state,
      rng,
      {
        type: "StartExpedition",
        siteId: "choose-trait-site",
        heroes: [{ id: "hero-1", archetypeId: "vanguard" }],
        enemies: [],
      },
      content,
    );
    const withOffer = withPendingOffer(started.state);

    const result = applyCommand(
      withOffer,
      started.rng,
      { type: "ChooseTrait", heroId: "hero-1", traitId: "iron-skin" },
      content,
    );

    expect(result.rejection).toBeUndefined();
    const hero = result.state.encounter?.heroes.find((h) => h.id === "hero-1");
    expect(hero?.traitIds).toEqual(["iron-skin"]);
    expect(hero?.stats.defense).toBe(8);
    expect(hero?.pendingTraitOfferIds).toEqual([]);
    const event = result.events.find((e) => e.type === "TraitChosen");
    expect(event).toMatchObject({
      heroId: "hero-1",
      traitId: "iron-skin",
      offeredTraitIds: ["iron-skin"],
    });
  });

  it("rejects a traitId that was not offered", () => {
    const { state, rng } = createInitialState("choose-trait-seed-2", content);
    const started = applyCommand(
      state,
      rng,
      {
        type: "StartExpedition",
        siteId: "choose-trait-site-2",
        heroes: [{ id: "hero-1", archetypeId: "vanguard" }],
        enemies: [],
      },
      content,
    );

    const result = applyCommand(
      started.state,
      started.rng,
      { type: "ChooseTrait", heroId: "hero-1", traitId: "iron-skin" },
      content,
    );
    expect(result.rejection?.reason).toBe("UnknownEntity");
  });

  it("rejects an unknown hero", () => {
    const { state, rng } = createInitialState("choose-trait-seed-3", content);
    const started = applyCommand(
      state,
      rng,
      {
        type: "StartExpedition",
        siteId: "choose-trait-site-3",
        heroes: [{ id: "hero-1", archetypeId: "vanguard" }],
        enemies: [],
      },
      content,
    );

    const result = applyCommand(
      started.state,
      started.rng,
      { type: "ChooseTrait", heroId: "no-such-hero", traitId: "iron-skin" },
      content,
    );
    expect(result.rejection?.reason).toBe("UnknownEntity");
  });

  it("allows a Stabilized (non-Active) hero to choose a trait", () => {
    const { state, rng } = createInitialState("choose-trait-seed-4", content);
    const started = applyCommand(
      state,
      rng,
      {
        type: "StartExpedition",
        siteId: "choose-trait-site-4",
        heroes: [{ id: "hero-1", archetypeId: "vanguard" }],
        enemies: [],
      },
      content,
    );
    const encounter = started.state.encounter;
    if (!encounter) throw new Error("expected an active encounter");
    const stabilizedWithOffer: SimulationState = {
      ...started.state,
      encounter: {
        ...encounter,
        heroes: encounter.heroes.map((hero) => ({
          ...hero,
          status: "Stabilized",
          pendingTraitOfferIds: ["iron-skin"],
        })),
      },
    };

    const result = applyCommand(
      stabilizedWithOffer,
      started.rng,
      { type: "ChooseTrait", heroId: "hero-1", traitId: "iron-skin" },
      content,
    );
    expect(result.rejection).toBeUndefined();
  });
});
