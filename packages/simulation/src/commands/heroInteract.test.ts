import { describe, expect, it } from "vitest";
import { applyCommand, createInitialState } from "../api.js";
import { withTileUpdated } from "../terrain/tileMutation.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { SimulationState } from "../types/simulationState.js";
import type { Tile } from "../types/tile.js";

const interactContent: ContentBundle = {
  traits: [],
  injuries: [],
  archetypes: [
    {
      id: "tester",
      name: "Tester",
      baseStats: [],
      startingActions: ["move", "basicInteract"],
      traitPoolTags: [],
      presentation: { description: "Test archetype." },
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
      id: "basicInteract",
      name: "Interact",
      kind: "Interact",
      actionPointCost: 1,
      range: 1,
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

function startOneHeroExpedition(seed: string) {
  const { state, rng } = createInitialState(seed, interactContent);
  return applyCommand(
    state,
    rng,
    {
      type: "StartExpedition",
      siteId: "interact-test-site",
      heroes: [{ id: "hero-1", archetypeId: "tester" }],
      enemies: [],
    },
    interactContent,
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

describe("HeroInteract", () => {
  it("destroys destructible cover", () => {
    const started = startOneHeroExpedition("interact-seed-1");
    const hero = started.state.encounter?.heroes[0];
    if (!hero) throw new Error("expected hero");
    const targetTile = { x: hero.position.x + 1, y: hero.position.y };
    const prepared = stateWithTileFeature(started.state, targetTile, {
      kind: "Cover",
      destructible: true,
    });

    const result = applyCommand(
      prepared,
      started.rng,
      { type: "HeroInteract", heroId: "hero-1", interactionId: "destroyCover", targetTile },
      interactContent,
    );

    expect(result.rejection).toBeUndefined();
    expect(result.state.activeMap?.tiles[targetTile.y * 12 + targetTile.x]?.feature.kind).toBe(
      "None",
    );
  });

  it("rejects interacting with a tile that has nothing to act on", () => {
    const started = startOneHeroExpedition("interact-seed-2");
    const hero = started.state.encounter?.heroes[0];
    if (!hero) throw new Error("expected hero");
    const targetTile = { x: hero.position.x + 1, y: hero.position.y };

    const result = applyCommand(
      started.state,
      started.rng,
      { type: "HeroInteract", heroId: "hero-1", interactionId: "destroyCover", targetTile },
      interactContent,
    );

    expect(result.rejection?.reason).toBe("UnknownEntity");
  });

  it("triggers a collapsing floor tile into a hazard", () => {
    const started = startOneHeroExpedition("interact-seed-3");
    const hero = started.state.encounter?.heroes[0];
    if (!hero) throw new Error("expected hero");
    const targetTile = { x: hero.position.x + 1, y: hero.position.y };
    const prepared = stateWithTileFeature(started.state, targetTile, { kind: "CollapsingFloor" });

    const result = applyCommand(
      prepared,
      started.rng,
      { type: "HeroInteract", heroId: "hero-1", interactionId: "triggerHazard", targetTile },
      interactContent,
    );

    expect(result.rejection).toBeUndefined();
    expect(result.state.activeMap?.tiles[targetTile.y * 12 + targetTile.x]?.feature.kind).toBe(
      "Hazard",
    );
  });

  it("ignites a flammable tile and consumes one action", () => {
    const started = startOneHeroExpedition("interact-seed-4");
    const hero = started.state.encounter?.heroes[0];
    if (!hero) throw new Error("expected hero");
    const targetTile = { x: hero.position.x + 1, y: hero.position.y };
    const prepared = stateWithTileFeature(started.state, targetTile, { kind: "Flammable" });

    const result = applyCommand(
      prepared,
      started.rng,
      { type: "HeroInteract", heroId: "hero-1", interactionId: "igniteFlammable", targetTile },
      interactContent,
    );

    expect(result.rejection).toBeUndefined();
    expect(result.state.activeMap?.tiles[targetTile.y * 12 + targetTile.x]?.feature.kind).toBe(
      "Fire",
    );
    const updatedHero = result.state.encounter?.heroes.find((h) => h.id === "hero-1");
    expect(updatedHero?.actionsRemaining).toBe(1);
  });

  it("rejects a target beyond interact range", () => {
    const started = startOneHeroExpedition("interact-seed-5");
    const hero = started.state.encounter?.heroes[0];
    if (!hero) throw new Error("expected hero");

    const result = applyCommand(
      started.state,
      started.rng,
      {
        type: "HeroInteract",
        heroId: "hero-1",
        interactionId: "destroyCover",
        targetTile: { x: hero.position.x + 5, y: hero.position.y },
      },
      interactContent,
    );

    expect(result.rejection?.reason).toBe("OutOfRange");
  });
});
