import { describe, expect, it } from "vitest";
import { applyCommand, createInitialState } from "../api.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { SimulationState } from "../types/simulationState.js";

const content: ContentBundle = {
  traits: [],
  injuries: [
    {
      id: "test-injury",
      name: "Test Injury",
      severity: "Minor",
      bodySlot: "leftArm",
      permanent: true,
      deathSaveModifier: 0,
      statModifiers: [{ stat: "power", delta: -1 }],
      disabledEquipmentSlots: [],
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
      baseStats: [],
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

function withDownedHero(state: SimulationState): SimulationState {
  if (!state.encounter) throw new Error("expected an active encounter");
  return {
    ...state,
    encounter: {
      ...state.encounter,
      heroes: state.encounter.heroes.map((hero) => ({ ...hero, status: "Downed", currentHp: 0 })),
    },
  };
}

function withDownedHeroOneSuccessFromStabilizing(state: SimulationState): SimulationState {
  if (!state.encounter) throw new Error("expected an active encounter");
  return {
    ...state,
    encounter: {
      ...state.encounter,
      heroes: state.encounter.heroes.map((hero) => ({
        ...hero,
        status: "Downed",
        currentHp: 0,
        deathSaveSuccesses: 2,
      })),
    },
  };
}

function withDownedHeroOneFailureFromDying(state: SimulationState): SimulationState {
  if (!state.encounter) throw new Error("expected an active encounter");
  return {
    ...state,
    encounter: {
      ...state.encounter,
      heroes: state.encounter.heroes.map((hero) => ({
        ...hero,
        status: "Downed",
        currentHp: 0,
        deathSaveFailures: 2,
      })),
    },
  };
}

describe("EndHeroTeamPhase Round Resolution: death saves", () => {
  it("rolls a death save for a Downed hero as part of the same round-resolution call", () => {
    const { state, rng } = createInitialState("round-death-save-seed", content);
    const started = applyCommand(
      state,
      rng,
      {
        type: "StartExpedition",
        siteId: "round-test-site",
        heroes: [{ id: "hero-1", archetypeId: "vanguard" }],
        enemies: [],
      },
      content,
    );
    const downed = withDownedHero(started.state);

    const ended = applyCommand(downed, started.rng, { type: "EndHeroTeamPhase" }, content);

    expect(ended.rejection).toBeUndefined();
    const rollEvent = ended.events.find((e) => e.type === "DeathSaveRolled");
    expect(rollEvent).toBeDefined();
    const hero = ended.state.encounter?.heroes.find((h) => h.id === "hero-1");
    expect(
      hero?.status === "Downed" || hero?.status === "Stabilized" || hero?.status === "Dead",
    ).toBe(true);
    expect((hero?.deathSaveSuccesses ?? 0) + (hero?.deathSaveFailures ?? 0)).toBe(1);
    // Round advances exactly once even though Enemy Phase, death saves, and fire propagation all
    // happened inside this single EndHeroTeamPhase call.
    expect(ended.state.encounter?.roundNumber).toBe(2);
  });

  it("does not roll a death save for an Active hero", () => {
    const { state, rng } = createInitialState("round-active-seed", content);
    const started = applyCommand(
      state,
      rng,
      {
        type: "StartExpedition",
        siteId: "round-test-site-2",
        heroes: [{ id: "hero-1", archetypeId: "vanguard" }],
        enemies: [],
      },
      content,
    );

    const ended = applyCommand(started.state, started.rng, { type: "EndHeroTeamPhase" }, content);
    expect(ended.events.some((e) => e.type === "DeathSaveRolled")).toBe(false);
  });

  it("applies a permanent injury when a hero stabilizes this round", () => {
    let found = false;
    for (let i = 0; i < 100 && !found; i++) {
      const { state, rng } = createInitialState(`round-injury-seed-${i}`, content);
      const started = applyCommand(
        state,
        rng,
        {
          type: "StartExpedition",
          siteId: "round-injury-site",
          heroes: [{ id: "hero-1", archetypeId: "vanguard" }],
          enemies: [],
        },
        content,
      );
      const nearlyStable = withDownedHeroOneSuccessFromStabilizing(started.state);
      const ended = applyCommand(nearlyStable, started.rng, { type: "EndHeroTeamPhase" }, content);
      const hero = ended.state.encounter?.heroes.find((h) => h.id === "hero-1");
      if (hero?.status === "Stabilized") {
        found = true;
        expect(ended.events.some((e) => e.type === "InjuryApplied")).toBe(true);
        expect(hero.injuryIds).toContain("test-injury");
        expect(hero.stats.power).toBe(-1);
      }
    }
    expect(found).toBe(true);
  });

  it("sets the expedition outcome to Regress and emits StoryOutcomeSet on a total party wipe", () => {
    let found = false;
    for (let i = 0; i < 100 && !found; i++) {
      const { state, rng } = createInitialState(`round-wipe-seed-${i}`, content);
      const started = applyCommand(
        state,
        rng,
        {
          type: "StartExpedition",
          siteId: "round-wipe-site",
          heroes: [{ id: "hero-1", archetypeId: "vanguard" }],
          enemies: [],
        },
        content,
      );
      const oneFailureFromDying = withDownedHeroOneFailureFromDying(started.state);
      const ended = applyCommand(
        oneFailureFromDying,
        started.rng,
        { type: "EndHeroTeamPhase" },
        content,
      );
      const hero = ended.state.encounter?.heroes.find((h) => h.id === "hero-1");
      if (hero?.status === "Dead") {
        found = true;
        expect(ended.state.expeditionOutcome).toBe("Regress");
        const event = ended.events.find((e) => e.type === "StoryOutcomeSet");
        expect(event).toMatchObject({ storyId: "round-wipe-site", outcome: "Regress" });
      }
    }
    expect(found).toBe(true);
  });
});
