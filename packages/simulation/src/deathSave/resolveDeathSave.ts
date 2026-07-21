import { manhattanDistance } from "../manhattanDistance.js";
import { type RngState, nextInt } from "../rng/index.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { DomainEvent } from "../types/domainEvent.js";
import type { Hero } from "../types/hero.js";

export type DeathSaveOutcome = {
  readonly hero: Hero;
  readonly rng: RngState;
  readonly events: readonly DomainEvent[];
};

/**
 * The locked death-save modifier table (docs/MILESTONE-01.md) references age, injuries, bleeding/
 * poisoned status, and a medical trait -- none of which exist on the Hero model yet (age/injuries
 * are later slices, status effects and traits are later slices too). Only protectedByAlly is
 * computed here, from live adjacency; the other modifier values stay in combatDefaults.deathSave
 * for those later slices to wire up rather than being faked against data that doesn't exist.
 */
export function resolveDeathSaveForHero(
  hero: Hero,
  allHeroes: readonly Hero[],
  content: ContentBundle,
  rng: RngState,
): DeathSaveOutcome {
  if (hero.status !== "Downed") {
    return { hero, rng, events: [] };
  }

  const protectedByAlly = allHeroes.some(
    (other) =>
      other.id !== hero.id &&
      other.status === "Active" &&
      manhattanDistance(other.position, hero.position) === 1,
  );
  const modifierTotal = protectedByAlly
    ? content.combatDefaults.deathSave.modifiers.protectedByAlly
    : 0;

  const draw = nextInt(rng, 20);
  const roll = draw.value + 1;
  const total = roll + modifierTotal;
  const success = total >= content.combatDefaults.deathSave.successThreshold;

  const successCount = hero.deathSaveSuccesses + (success ? 1 : 0);
  const failureCount = hero.deathSaveFailures + (success ? 0 : 1);

  const events: DomainEvent[] = [
    {
      type: "DeathSaveRolled",
      heroId: hero.id,
      roll,
      modifierTotal,
      total,
      success,
      successCount,
      failureCount,
      automatic: false,
    },
  ];

  let updatedHero: Hero = {
    ...hero,
    deathSaveSuccesses: successCount,
    deathSaveFailures: failureCount,
  };
  if (successCount >= content.combatDefaults.deathSave.successesToStabilize) {
    updatedHero = { ...updatedHero, status: "Stabilized" };
    events.push({ type: "HeroStabilized", heroId: hero.id });
  } else if (failureCount >= content.combatDefaults.deathSave.failuresToDie) {
    updatedHero = { ...updatedHero, status: "Dead" };
    events.push({ type: "HeroDied", heroId: hero.id });
  }

  return { hero: updatedHero, rng: draw.state, events };
}

/** "additional damage while Downed -> +1 automatic failure" (docs/MILESTONE-01.md), no roll involved. */
export function applyDamageWhileDowned(
  hero: Hero,
  content: ContentBundle,
): { hero: Hero; events: readonly DomainEvent[] } {
  if (hero.status !== "Downed") {
    return { hero, events: [] };
  }
  const autoFailures = content.combatDefaults.deathSave.additionalDamageWhileDownedAutoFailures;
  if (autoFailures <= 0) {
    return { hero, events: [] };
  }

  const failureCount = hero.deathSaveFailures + autoFailures;
  const events: DomainEvent[] = [
    {
      type: "DeathSaveRolled",
      heroId: hero.id,
      roll: 0,
      modifierTotal: 0,
      total: 0,
      success: false,
      successCount: hero.deathSaveSuccesses,
      failureCount,
      automatic: true,
    },
  ];

  let updatedHero: Hero = { ...hero, deathSaveFailures: failureCount };
  if (failureCount >= content.combatDefaults.deathSave.failuresToDie) {
    updatedHero = { ...updatedHero, status: "Dead" };
    events.push({ type: "HeroDied", heroId: hero.id });
  }

  return { hero: updatedHero, events };
}
