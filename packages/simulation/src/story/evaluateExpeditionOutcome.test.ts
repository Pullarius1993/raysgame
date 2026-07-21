import { describe, expect, it } from "vitest";
import type { EncounterState } from "../types/encounter.js";
import type { Enemy } from "../types/enemy.js";
import type { Hero } from "../types/hero.js";
import { evaluateExpeditionOutcome } from "./evaluateExpeditionOutcome.js";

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

describe("evaluateExpeditionOutcome", () => {
  it("returns null while both sides have active/undefeated members", () => {
    expect(evaluateExpeditionOutcome(encounter())).toBeNull();
  });

  it("returns Advance when every enemy is Dead", () => {
    const state = encounter({
      enemies: [enemy({ status: "Dead" }), enemy({ id: "enemy-2", status: "Dead" })],
    });
    expect(evaluateExpeditionOutcome(state)).toBe("Advance");
  });

  it("does not return Advance when there were never any enemies", () => {
    expect(evaluateExpeditionOutcome(encounter({ enemies: [] }))).toBeNull();
  });

  it("returns Regress when every hero is Dead", () => {
    const state = encounter({ heroes: [hero({ status: "Dead" })] });
    expect(evaluateExpeditionOutcome(state)).toBe("Regress");
  });

  it("returns Stall when no hero remains Active but not all are Dead", () => {
    const state = encounter({
      heroes: [hero({ status: "Downed" }), hero({ id: "hero-2", status: "Stabilized" })],
    });
    expect(evaluateExpeditionOutcome(state)).toBe("Stall");
  });

  it("prioritizes Advance over Stall when both enemies are dead and heroes are incapacitated", () => {
    const state = encounter({
      enemies: [enemy({ status: "Dead" })],
      heroes: [hero({ status: "Downed" })],
    });
    expect(evaluateExpeditionOutcome(state)).toBe("Advance");
  });
});
