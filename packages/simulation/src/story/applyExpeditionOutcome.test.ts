import { describe, expect, it } from "vitest";
import type { EncounterState } from "../types/encounter.js";
import type { Enemy } from "../types/enemy.js";
import type { Hero } from "../types/hero.js";
import { applyExpeditionOutcome } from "./applyExpeditionOutcome.js";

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

function enemy(overrides: Partial<Enemy> = {}): Enemy {
  return {
    id: "enemy-1",
    archetypeId: "marauder",
    position: { x: 5, y: 5 },
    maxHp: 6,
    currentHp: 6,
    status: "Active",
    ...overrides,
  };
}

function encounter(overrides: Partial<EncounterState> = {}): EncounterState {
  return {
    phase: "HeroTeam",
    roundNumber: 1,
    heroes: [hero()],
    enemies: [enemy()],
    siteId: "test-site",
    ...overrides,
  };
}

describe("applyExpeditionOutcome", () => {
  it("emits StoryOutcomeSet with the site as storyId the first time an outcome resolves", () => {
    const victory = encounter({ enemies: [enemy({ status: "Dead" })] });
    const result = applyExpeditionOutcome(null, victory);
    expect(result.expeditionOutcome).toBe("Advance");
    expect(result.events).toEqual([
      { type: "StoryOutcomeSet", storyId: "test-site", outcome: "Advance" },
    ]);
  });

  it("is idempotent: an already-set outcome is never re-evaluated or overwritten", () => {
    const wipe = encounter({ heroes: [hero({ status: "Dead" })] });
    const result = applyExpeditionOutcome("Advance", wipe);
    expect(result.expeditionOutcome).toBe("Advance");
    expect(result.events).toEqual([]);
  });

  it("returns no events while the outcome is still undecided", () => {
    const result = applyExpeditionOutcome(null, encounter());
    expect(result.expeditionOutcome).toBeNull();
    expect(result.events).toEqual([]);
  });
});
