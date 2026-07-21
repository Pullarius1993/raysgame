import { type ContentBundle, applyCommand, createInitialState } from "@tdc/simulation";
import { describe, expect, it } from "vitest";
import { restoreSnapshot, takeSnapshot } from "./snapshot.js";

const content: ContentBundle = {
  traits: [
    {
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
    },
  ],
  injuries: [
    {
      id: "crushed-arm",
      name: "Crushed Arm",
      severity: "Major",
      bodySlot: "leftArm",
      permanent: true,
      deathSaveModifier: -1,
      statModifiers: [{ stat: "power", delta: -2 }],
      disabledEquipmentSlots: ["leftArm"],
      disabledActions: [],
      grantedTraitPoolTags: [],
      visualOverrides: [],
      recoveryOptions: [],
      storyTags: [],
    },
  ],
  archetypes: [
    {
      id: "vanguard",
      name: "Vanguard",
      baseStats: [
        { stat: "power", value: 8 },
        { stat: "defense", value: 6 },
      ],
      startingActions: ["move", "basicMeleeAttack"],
      traitPoolTags: [],
      presentation: { description: "Front-line melee fighter." },
    },
    {
      id: "marauder",
      name: "Marauder",
      baseStats: [],
      startingActions: ["move", "basicMeleeAttack"],
      traitPoolTags: [],
      presentation: { description: "Hostile enemy." },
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
      wallDensityBasisPoints: 1800,
      coverObjectCount: 4,
      collapsingFloorTileCount: 1,
      flammablePatchSize: 5,
    },
  },
};

/** Plays out a small but non-trivial sequence: map gen, hero movement, a full round, so the
 * snapshot under test carries a real tile grid, hero/enemy state, and a non-initial rng lineage --
 * not just the empty placeholder state from the scaffold-era test. */
function playASlice() {
  const { state: initial, rng: initialRng } = createInitialState("persistence-slice-seed", content);
  const started = applyCommand(
    initial,
    initialRng,
    {
      type: "StartExpedition",
      siteId: "persistence-test-site",
      heroes: [
        { id: "hero-1", archetypeId: "vanguard" },
        { id: "hero-2", archetypeId: "vanguard" },
      ],
      enemies: [{ id: "enemy-1", archetypeId: "marauder" }],
    },
    content,
  );
  if (started.rejection) throw new Error(`unexpected rejection: ${started.rejection.message}`);

  const hero1 = started.state.encounter?.heroes.find((h) => h.id === "hero-1");
  if (!hero1) throw new Error("expected hero-1");

  const moved = applyCommand(
    started.state,
    started.rng,
    {
      type: "HeroMove",
      heroId: "hero-1",
      destination: { x: hero1.position.x, y: hero1.position.y === 1 ? 2 : 1 },
    },
    content,
  );

  const ended = applyCommand(moved.state, moved.rng, { type: "EndHeroTeamPhase" }, content);

  return ended;
}

describe("save/load round trip against real gameplay state", () => {
  it("save_load_round_trip_preserves_canonical_state", () => {
    const { state, rng } = playASlice();

    const envelope = takeSnapshot(state, rng, 42);
    const restored = restoreSnapshot(envelope);

    expect(restored.state).toEqual(state);
    expect(restored.rng).toEqual(rng);
  });

  it("round-trips a map with tiles, live heroes, and an enemy", () => {
    const { state, rng } = playASlice();
    const restored = restoreSnapshot(takeSnapshot(state, rng, 1));

    expect(restored.state.activeMap?.tiles.length).toBe(12 * 12);
    expect(restored.state.encounter?.heroes).toHaveLength(2);
    expect(restored.state.encounter?.enemies).toHaveLength(1);
    expect(restored.state.encounter?.roundNumber).toBe(2);
  });

  it("continuing play after a restore is deterministic and matches continuing without restoring", () => {
    const { state, rng } = playASlice();
    const restored = restoreSnapshot(takeSnapshot(state, rng, 7));

    const continuedFromOriginal = applyCommand(state, rng, { type: "EndHeroTeamPhase" }, content);
    const continuedFromRestored = applyCommand(
      restored.state,
      restored.rng,
      { type: "EndHeroTeamPhase" },
      content,
    );

    expect(continuedFromRestored.state).toEqual(continuedFromOriginal.state);
    expect(continuedFromRestored.rng).toEqual(continuedFromOriginal.rng);
    expect(continuedFromRestored.events).toEqual(continuedFromOriginal.events);
  });

  it("preserves the taken chronicle time and rejects a payload with the wrong schema version", () => {
    const { state, rng } = playASlice();
    const envelope = takeSnapshot(state, rng, 99);
    expect(envelope.takenAtChronicleTime).toBe(99);
    expect(() => restoreSnapshot({ ...envelope, schemaVersion: 2 as 1 })).toThrow();
  });
});
