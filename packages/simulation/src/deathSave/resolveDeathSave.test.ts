import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createRngFromSeed } from "../rng/index.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";
import { applyDamageWhileDowned, resolveDeathSaveForHero } from "./resolveDeathSave.js";

const content: ContentBundle = {
  traits: [],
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

function downedHero(overrides: Partial<Hero> = {}): Hero {
  return {
    id: "hero-1",
    archetypeId: "vanguard",
    position: { x: 5, y: 5 },
    maxHp: 10,
    currentHp: 0,
    actionsRemaining: 0,
    status: "Downed",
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

describe("resolveDeathSaveForHero", () => {
  it("is a no-op for a hero who is not Downed", () => {
    const active = downedHero({ status: "Active" });
    const result = resolveDeathSaveForHero(active, [active], content, createRngFromSeed("noop"));
    expect(result.events).toEqual([]);
    expect(result.hero).toBe(active);
  });

  it("downed_hero_stabilizes_after_three_successes", () => {
    // Roll chains are deterministic but which terminal state (Stabilized vs Dead) comes first is
    // seed-dependent, same as a real d20 sequence would be; search fixed seeds for one that
    // stabilizes to exercise that transition deterministically.
    let finalHero: Hero | undefined;
    for (let seedIndex = 0; seedIndex < 100 && !finalHero; seedIndex++) {
      let hero = downedHero();
      let rng = createRngFromSeed(`stabilize-seed-${seedIndex}`);
      let rounds = 0;
      while (hero.status === "Downed" && rounds < 20) {
        const outcome = resolveDeathSaveForHero(hero, [hero], content, rng);
        hero = outcome.hero;
        rng = outcome.rng;
        rounds++;
      }
      if (hero.status === "Stabilized") finalHero = hero;
    }
    expect(finalHero?.status).toBe("Stabilized");
    expect(finalHero?.deathSaveSuccesses).toBeGreaterThanOrEqual(3);
    expect(finalHero?.deathSaveFailures).toBeLessThan(3);
  });

  it("downed_hero_dies_after_three_failures", () => {
    // With no positive modifier, a roll of 1-9 (out of 1-20) fails against successThreshold 10.
    // Pre-seed the hero at 2 prior failures and search fixed seeds for one whose single roll fails,
    // deterministically exercising the failuresToDie -> Dead transition.
    const hero = downedHero({ deathSaveFailures: 2 });
    let result: ReturnType<typeof resolveDeathSaveForHero> | undefined;
    for (let i = 0; i < 100; i++) {
      const candidate = resolveDeathSaveForHero(
        hero,
        [hero],
        content,
        createRngFromSeed(`death-seed-${i}`),
      );
      if (candidate.hero.status === "Dead") {
        result = candidate;
        break;
      }
    }
    expect(result?.hero.status).toBe("Dead");
    expect(result?.hero.deathSaveFailures).toBeGreaterThanOrEqual(3);
    expect(result?.events.some((e) => e.type === "HeroDied")).toBe(true);
  });

  it("grants +1 (protectedByAlly) when an Active ally is orthogonally adjacent", () => {
    const hero = downedHero({ position: { x: 5, y: 5 } });
    const ally: Hero = {
      ...downedHero({ id: "hero-2", status: "Active", position: { x: 5, y: 6 } }),
    };
    const withAlly = resolveDeathSaveForHero(
      hero,
      [hero, ally],
      content,
      createRngFromSeed("adjacent-ally"),
    );
    const withoutAlly = resolveDeathSaveForHero(
      hero,
      [hero, { ...ally, position: { x: 9, y: 9 } }],
      content,
      createRngFromSeed("adjacent-ally"),
    );
    const withAllyEvent = withAlly.events.find((e) => e.type === "DeathSaveRolled");
    const withoutAllyEvent = withoutAlly.events.find((e) => e.type === "DeathSaveRolled");
    expect(
      withAllyEvent && "modifierTotal" in withAllyEvent ? withAllyEvent.modifierTotal : undefined,
    ).toBe(1);
    expect(
      withoutAllyEvent && "modifierTotal" in withoutAllyEvent
        ? withoutAllyEvent.modifierTotal
        : undefined,
    ).toBe(0);
  });

  it("property_death_save_modifiers_never_produce_nan_or_infinity", () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }),
        fc.integer({ min: -20, max: 20 }),
        fc.integer({ min: -20, max: 20 }),
        (seed, allyX, allyY) => {
          const hero = downedHero();
          const ally = downedHero({
            id: "hero-2",
            status: "Active",
            position: { x: allyX, y: allyY },
          });
          const outcome = resolveDeathSaveForHero(
            hero,
            [hero, ally],
            content,
            createRngFromSeed(seed),
          );
          const event = outcome.events.find((e) => e.type === "DeathSaveRolled");
          if (!event || !("modifierTotal" in event)) return true;
          return (
            Number.isFinite(event.modifierTotal) &&
            Number.isFinite(event.total) &&
            Number.isFinite(event.roll) &&
            !Number.isNaN(event.modifierTotal) &&
            !Number.isNaN(event.total)
          );
        },
      ),
      { numRuns: 200 },
    );
  });
});

describe("applyDamageWhileDowned", () => {
  it("downed_damage_adds_failure", () => {
    const hero = downedHero({ deathSaveFailures: 0 });
    const result = applyDamageWhileDowned(hero, content);
    expect(result.hero.deathSaveFailures).toBe(1);
    const event = result.events.find((e) => e.type === "DeathSaveRolled");
    expect(event).toMatchObject({ automatic: true, success: false });
  });

  it("kills a hero if the auto-failure reaches the failure threshold", () => {
    const hero = downedHero({ deathSaveFailures: 2 });
    const result = applyDamageWhileDowned(hero, content);
    expect(result.hero.status).toBe("Dead");
    expect(result.events.some((e) => e.type === "HeroDied")).toBe(true);
  });

  it("is a no-op for a hero who is not Downed", () => {
    const hero = downedHero({ status: "Active" });
    const result = applyDamageWhileDowned(hero, content);
    expect(result.events).toEqual([]);
    expect(result.hero).toBe(hero);
  });
});
