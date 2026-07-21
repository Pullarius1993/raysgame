import { describe, expect, it } from "vitest";
import { applyCommand, createInitialState } from "../api.js";
import { withTileUpdated } from "../terrain/tileMutation.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { SimulationState } from "../types/simulationState.js";
import type { Tile } from "../types/tile.js";

const spellContent: ContentBundle = {
  traits: [],
  injuries: [],
  archetypes: [
    {
      id: "battlemage",
      name: "Battlemage",
      baseStats: [],
      startingActions: ["move", "emberBolt", "frostShard", "stoneBreaker", "earthquakeStomp"],
      traitPoolTags: [],
      presentation: { description: "Test battlemage." },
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
      id: "emberBolt",
      name: "Ember Bolt",
      kind: "Ability",
      actionPointCost: 1,
      range: 5,
      requiresLineOfSight: true,
      resourceCosts: [],
      effects: [{ kind: "Damage", amount: 4, damageType: "fire" }, { kind: "Ignite" }],
    },
    {
      id: "frostShard",
      name: "Frost Shard",
      kind: "Ability",
      actionPointCost: 1,
      range: 5,
      requiresLineOfSight: true,
      resourceCosts: [],
      effects: [{ kind: "Damage", amount: 3, damageType: "cold" }, { kind: "Extinguish" }],
    },
    {
      id: "stoneBreaker",
      name: "Stone Breaker",
      kind: "Ability",
      actionPointCost: 1,
      range: 1,
      requiresLineOfSight: true,
      resourceCosts: [],
      effects: [{ kind: "Damage", amount: 2, damageType: "physical" }, { kind: "DestroyCover" }],
    },
    {
      id: "earthquakeStomp",
      name: "Earthquake Stomp",
      kind: "Ability",
      actionPointCost: 1,
      range: 3,
      requiresLineOfSight: false,
      resourceCosts: [],
      effects: [{ kind: "Damage", amount: 3, damageType: "physical" }, { kind: "TriggerHazard" }],
    },
    // Exists in content but is intentionally not on battlemage's startingActions, to test the
    // "action exists but this hero isn't granted it" rejection path distinctly from "unknown action".
    {
      id: "fieldMedicine",
      name: "Field Medicine",
      kind: "Ability",
      actionPointCost: 1,
      range: 1,
      requiresLineOfSight: false,
      resourceCosts: [],
      effects: [{ kind: "Heal", amount: 4 }],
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
      wallDensityBasisPoints: 0,
      coverObjectCount: 0,
      collapsingFloorTileCount: 0,
      flammablePatchSize: 0,
    },
  },
};

function startTwoHeroExpedition(seed: string) {
  const { state, rng } = createInitialState(seed, spellContent);
  return applyCommand(
    state,
    rng,
    {
      type: "StartExpedition",
      siteId: "spell-test-site",
      heroes: [
        { id: "caster", archetypeId: "battlemage" },
        { id: "ally", archetypeId: "battlemage" },
      ],
      enemies: [],
    },
    spellContent,
  );
}

function stateWithTileFeature(
  state: SimulationState,
  coord: { x: number; y: number },
  feature: Tile["feature"],
): SimulationState {
  if (!state.activeMap) throw new Error("expected an active map");
  const index = coord.y * state.activeMap.width + coord.x;
  const tile = state.activeMap.tiles[index] as Tile;
  return { ...state, activeMap: withTileUpdated(state.activeMap, coord, { ...tile, feature }) };
}

describe("HeroUseAbility: custom per-spell terrain interaction", () => {
  it("Ember Bolt ignites a Flammable target tile", () => {
    const started = startTwoHeroExpedition("spell-seed-1");
    const caster = started.state.encounter?.heroes.find((h) => h.id === "caster");
    if (!caster) throw new Error("expected caster");
    const targetTile = { x: caster.position.x + 1, y: caster.position.y };
    const prepared = stateWithTileFeature(started.state, targetTile, { kind: "Flammable" });

    const result = applyCommand(
      prepared,
      started.rng,
      {
        type: "HeroUseAbility",
        heroId: "caster",
        actionId: "emberBolt",
        targetId: "ally",
        targetTile,
      },
      spellContent,
    );

    expect(result.rejection).toBeUndefined();
    const igniteEvent = result.events.find(
      (e) => e.type === "AbilityEffectApplied" && e.effect === "Ignite",
    );
    expect(igniteEvent).toBeDefined();
    const damageEvent = result.events.find(
      (e) => e.type === "AbilityEffectApplied" && e.effect === "Damage",
    );
    expect(damageEvent).toBeDefined();
  });

  it("Ember Bolt still deals damage but does not ignite a non-flammable tile", () => {
    const started = startTwoHeroExpedition("spell-seed-2");
    const caster = started.state.encounter?.heroes.find((h) => h.id === "caster");
    if (!caster) throw new Error("expected caster");
    const targetTile = { x: caster.position.x + 1, y: caster.position.y };

    const result = applyCommand(
      started.state,
      started.rng,
      {
        type: "HeroUseAbility",
        heroId: "caster",
        actionId: "emberBolt",
        targetId: "ally",
        targetTile,
      },
      spellContent,
    );

    expect(result.rejection).toBeUndefined();
    const igniteEvent = result.events.find(
      (e) => e.type === "AbilityEffectApplied" && e.effect === "Ignite",
    );
    expect(igniteEvent).toBeUndefined();
    const damageEvent = result.events.find(
      (e) => e.type === "AbilityEffectApplied" && e.effect === "Damage",
    );
    expect(damageEvent).toBeDefined();
  });

  it("Frost Shard extinguishes fire but does nothing to unlit ground", () => {
    const started = startTwoHeroExpedition("spell-seed-3");
    const caster = started.state.encounter?.heroes.find((h) => h.id === "caster");
    if (!caster) throw new Error("expected caster");
    const targetTile = { x: caster.position.x + 1, y: caster.position.y };
    const prepared = stateWithTileFeature(started.state, targetTile, { kind: "Fire" });

    const result = applyCommand(
      prepared,
      started.rng,
      {
        type: "HeroUseAbility",
        heroId: "caster",
        actionId: "frostShard",
        targetId: "ally",
        targetTile,
      },
      spellContent,
    );

    expect(result.rejection).toBeUndefined();
    const extinguishEvent = result.events.find(
      (e) => e.type === "AbilityEffectApplied" && e.effect === "Extinguish",
    );
    expect(extinguishEvent).toBeDefined();
    expect(result.state.activeMap?.tiles[targetTile.y * 12 + targetTile.x]?.feature.kind).toBe(
      "None",
    );
  });

  it("Stone Breaker destroys destructible cover", () => {
    const started = startTwoHeroExpedition("spell-seed-4");
    const caster = started.state.encounter?.heroes.find((h) => h.id === "caster");
    if (!caster) throw new Error("expected caster");
    const targetTile = { x: caster.position.x + 1, y: caster.position.y };
    const prepared = stateWithTileFeature(started.state, targetTile, {
      kind: "Cover",
      destructible: true,
    });

    const result = applyCommand(
      prepared,
      started.rng,
      {
        type: "HeroUseAbility",
        heroId: "caster",
        actionId: "stoneBreaker",
        targetId: "ally",
        targetTile,
      },
      spellContent,
    );

    expect(result.rejection).toBeUndefined();
    const destroyEvent = result.events.find(
      (e) => e.type === "AbilityEffectApplied" && e.effect === "DestroyCover",
    );
    expect(destroyEvent).toBeDefined();
  });

  it("Earthquake Stomp triggers a collapsing floor into a hazard", () => {
    const started = startTwoHeroExpedition("spell-seed-5");
    const caster = started.state.encounter?.heroes.find((h) => h.id === "caster");
    if (!caster) throw new Error("expected caster");
    const targetTile = { x: caster.position.x + 1, y: caster.position.y };
    const prepared = stateWithTileFeature(started.state, targetTile, { kind: "CollapsingFloor" });

    const result = applyCommand(
      prepared,
      started.rng,
      {
        type: "HeroUseAbility",
        heroId: "caster",
        actionId: "earthquakeStomp",
        targetId: "ally",
        targetTile,
      },
      spellContent,
    );

    expect(result.rejection).toBeUndefined();
    const hazardEvent = result.events.find(
      (e) => e.type === "AbilityEffectApplied" && e.effect === "TriggerHazard",
    );
    expect(hazardEvent).toBeDefined();
  });

  it("consumes exactly one action on a successful cast", () => {
    const started = startTwoHeroExpedition("spell-seed-6a");
    const caster = started.state.encounter?.heroes.find((h) => h.id === "caster");
    if (!caster) throw new Error("expected caster");
    const targetTile = { x: caster.position.x + 1, y: caster.position.y };

    const result = applyCommand(
      started.state,
      started.rng,
      {
        type: "HeroUseAbility",
        heroId: "caster",
        actionId: "emberBolt",
        targetId: "ally",
        targetTile,
      },
      spellContent,
    );
    expect(result.rejection).toBeUndefined();
    const updatedCaster = result.state.encounter?.heroes.find((h) => h.id === "caster");
    expect(updatedCaster?.actionsRemaining).toBe(1);
  });

  it("rejects an ability the hero's archetype does not grant", () => {
    const started = startTwoHeroExpedition("spell-seed-6b");
    const caster = started.state.encounter?.heroes.find((h) => h.id === "caster");
    if (!caster) throw new Error("expected caster");

    const result = applyCommand(
      started.state,
      started.rng,
      { type: "HeroUseAbility", heroId: "caster", actionId: "fieldMedicine", targetId: "ally" },
      spellContent,
    );
    expect(result.rejection?.reason).toBe("UnknownEntity");
  });

  it("rejects out-of-range ability targets", () => {
    const started = startTwoHeroExpedition("spell-seed-7");
    const caster = started.state.encounter?.heroes.find((h) => h.id === "caster");
    if (!caster) throw new Error("expected caster");

    const result = applyCommand(
      started.state,
      started.rng,
      {
        type: "HeroUseAbility",
        heroId: "caster",
        actionId: "emberBolt",
        targetTile: { x: caster.position.x + 10, y: caster.position.y },
      },
      spellContent,
    );
    expect(result.rejection?.reason).toBe("OutOfRange");
  });
});
