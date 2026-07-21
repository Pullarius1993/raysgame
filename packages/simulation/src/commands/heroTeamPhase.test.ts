import { describe, expect, it } from "vitest";
import { applyCommand, createInitialState } from "../api.js";
import type { ContentBundle } from "../types/contentBundle.js";

const openMapContent: ContentBundle = {
  traits: [],
  injuries: [],
  archetypes: [
    {
      id: "tester",
      name: "Tester",
      baseStats: [],
      startingActions: ["move"],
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
    // Zeroed obstacle counts make reachability deterministic and easy to reason about in tests.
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

function startFourHeroExpedition(seed: string) {
  const { state, rng } = createInitialState(seed, openMapContent);
  const result = applyCommand(
    state,
    rng,
    {
      type: "StartExpedition",
      siteId: "test-site",
      heroes: [
        { id: "hero-1", archetypeId: "tester" },
        { id: "hero-2", archetypeId: "tester" },
        { id: "hero-3", archetypeId: "tester" },
        { id: "hero-4", archetypeId: "tester" },
      ],
      enemies: [],
    },
    openMapContent,
  );
  return result;
}

describe("Hero Team Phase", () => {
  it("StartExpedition spawns four heroes with full actions on an active map", () => {
    const result = startFourHeroExpedition("hero-team-seed-1");
    expect(result.rejection).toBeUndefined();
    expect(result.state.encounter?.phase).toBe("HeroTeam");
    expect(result.state.encounter?.heroes).toHaveLength(4);
    for (const hero of result.state.encounter?.heroes ?? []) {
      expect(hero.actionsRemaining).toBe(2);
      expect(hero.currentHp).toBe(10);
    }
  });

  it("hero_cannot_spend_more_than_two_actions", () => {
    const started = startFourHeroExpedition("hero-team-seed-2");
    const hero1 = started.state.encounter?.heroes.find((h) => h.id === "hero-1");
    if (!hero1) throw new Error("expected hero-1 to exist");

    const move1 = applyCommand(
      started.state,
      started.rng,
      {
        type: "HeroMove",
        heroId: "hero-1",
        destination: { x: hero1.position.x, y: hero1.position.y + 1 },
      },
      openMapContent,
    );
    expect(move1.rejection).toBeUndefined();
    const heroAfterFirst = move1.state.encounter?.heroes.find((h) => h.id === "hero-1");
    expect(heroAfterFirst?.actionsRemaining).toBe(1);

    const move2 = applyCommand(
      move1.state,
      move1.rng,
      {
        type: "HeroMove",
        heroId: "hero-1",
        destination: { x: hero1.position.x, y: hero1.position.y + 2 },
      },
      openMapContent,
    );
    expect(move2.rejection).toBeUndefined();
    const heroAfterSecond = move2.state.encounter?.heroes.find((h) => h.id === "hero-1");
    expect(heroAfterSecond?.actionsRemaining).toBe(0);

    // command_rejected_when_hero_has_no_actions_left
    const move3 = applyCommand(
      move2.state,
      move2.rng,
      {
        type: "HeroMove",
        heroId: "hero-1",
        destination: { x: hero1.position.x, y: hero1.position.y + 3 },
      },
      openMapContent,
    );
    expect(move3.rejection?.reason).toBe("NoActionsRemaining");
    expect(move3.state).toBe(move2.state);
  });

  it("team_phase_allows_interleaved_hero_actions / interleaved_actions_from_multiple_heroes_in_one_phase", () => {
    const started = startFourHeroExpedition("hero-team-seed-3");
    const heroes = started.state.encounter?.heroes ?? [];
    const hero1 = heroes.find((h) => h.id === "hero-1");
    const hero2 = heroes.find((h) => h.id === "hero-2");
    if (!hero1 || !hero2) throw new Error("expected hero-1 and hero-2 to exist");

    // hero-1 acts once, then hero-2 acts, then hero-1 acts again: order is not enforced.
    const step1 = applyCommand(
      started.state,
      started.rng,
      {
        type: "HeroMove",
        heroId: "hero-1",
        destination: { x: hero1.position.x, y: hero1.position.y + 1 },
      },
      openMapContent,
    );
    expect(step1.rejection).toBeUndefined();

    const step2 = applyCommand(
      step1.state,
      step1.rng,
      {
        type: "HeroMove",
        heroId: "hero-2",
        destination: { x: hero2.position.x, y: hero2.position.y + 1 },
      },
      openMapContent,
    );
    expect(step2.rejection).toBeUndefined();

    const step3 = applyCommand(
      step2.state,
      step2.rng,
      {
        type: "HeroMove",
        heroId: "hero-1",
        destination: { x: hero1.position.x, y: hero1.position.y + 2 },
      },
      openMapContent,
    );
    expect(step3.rejection).toBeUndefined();

    const finalHero1 = step3.state.encounter?.heroes.find((h) => h.id === "hero-1");
    const finalHero2 = step3.state.encounter?.heroes.find((h) => h.id === "hero-2");
    expect(finalHero1?.actionsRemaining).toBe(0);
    expect(finalHero2?.actionsRemaining).toBe(1);
  });

  it("rejects a move beyond the move action's range", () => {
    const started = startFourHeroExpedition("hero-team-seed-4");
    const hero1 = started.state.encounter?.heroes.find((h) => h.id === "hero-1");
    if (!hero1) throw new Error("expected hero-1 to exist");

    const result = applyCommand(
      started.state,
      started.rng,
      {
        type: "HeroMove",
        heroId: "hero-1",
        destination: { x: hero1.position.x + 10, y: hero1.position.y },
      },
      openMapContent,
    );
    expect(result.rejection?.reason).toBe("OutOfRange");
  });

  it("rejects moving onto a tile occupied by another hero", () => {
    const started = startFourHeroExpedition("hero-team-seed-5");
    const heroes = started.state.encounter?.heroes ?? [];
    const hero1 = heroes.find((h) => h.id === "hero-1");
    const hero2 = heroes.find((h) => h.id === "hero-2");
    if (!hero1 || !hero2) throw new Error("expected hero-1 and hero-2 to exist");

    const result = applyCommand(
      started.state,
      started.rng,
      { type: "HeroMove", heroId: "hero-1", destination: hero2.position },
      openMapContent,
    );
    expect(result.rejection?.reason).toBe("UnreachableTile");
  });

  it("EndHeroTeamPhase resolves the Enemy Phase synchronously and returns to HeroTeam for the next round", () => {
    const started = startFourHeroExpedition("hero-team-seed-6");
    const hero1 = started.state.encounter?.heroes.find((h) => h.id === "hero-1");
    if (!hero1) throw new Error("expected hero-1 to exist");

    const moved = applyCommand(
      started.state,
      started.rng,
      {
        type: "HeroMove",
        heroId: "hero-1",
        destination: { x: hero1.position.x, y: hero1.position.y + 1 },
      },
      openMapContent,
    );
    expect(moved.state.encounter?.heroes.find((h) => h.id === "hero-1")?.actionsRemaining).toBe(1);

    const ended = applyCommand(
      moved.state,
      moved.rng,
      { type: "EndHeroTeamPhase" },
      openMapContent,
    );
    expect(ended.rejection).toBeUndefined();
    // No enemies in this fixture, so the Enemy Phase does nothing and control returns straight to
    // HeroTeam for round 2 with actions reset - there is no client-facing "EnemyPhaseComplete" step.
    expect(ended.state.encounter?.phase).toBe("HeroTeam");
    expect(ended.state.encounter?.roundNumber).toBe(2);
    expect(ended.state.encounter?.heroes.find((h) => h.id === "hero-1")?.actionsRemaining).toBe(2);

    const nextRoundMove = applyCommand(
      ended.state,
      ended.rng,
      {
        type: "HeroMove",
        heroId: "hero-1",
        destination: { x: hero1.position.x, y: hero1.position.y + 2 },
      },
      openMapContent,
    );
    expect(nextRoundMove.rejection).toBeUndefined();
  });

  it("rejects EndHeroTeamPhase when no encounter is active", () => {
    const { state, rng } = createInitialState("hero-team-seed-7", openMapContent);
    const result = applyCommand(state, rng, { type: "EndHeroTeamPhase" }, openMapContent);
    expect(result.rejection?.reason).toBe("WrongPhase");
  });
});
