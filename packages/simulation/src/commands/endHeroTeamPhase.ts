import { resolveDeathSaveForHero } from "../deathSave/index.js";
import { resolveEnemyPhase } from "../enemyAi/resolveEnemyPhase.js";
import { applyInjuryToHero, pickInjuryForHero } from "../injury/index.js";
import { type RngState, forkRng } from "../rng/index.js";
import { applyExpeditionOutcome } from "../story/index.js";
import { propagateFire } from "../terrain/fireSpread.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { DomainEvent } from "../types/domainEvent.js";
import type { EncounterState } from "../types/encounter.js";
import type { Hero } from "../types/hero.js";
import type { SimulationState } from "../types/simulationState.js";
import type { CommandResult } from "./types.js";

/**
 * Resolves the entire Enemy Phase and Round Resolution synchronously in one call — there is no
 * separate client-driven "EnemyPhaseComplete" command (docs/MILESTONE-01.md explicitly forbids
 * trusting one), so the whole enemy turn is server-computed deterministically here before handing
 * control back to the Hero Team Phase for the next round.
 *
 * Round Resolution order (docs/FULL-DESIGN-SPEC.md §8.1): Enemy Phase, then death saves for any
 * Downed hero (including ones just downed this round) with a permanent injury applied to anyone
 * who stabilizes, then environmental propagation.
 */
export function handleEndHeroTeamPhase(
  state: SimulationState,
  rng: RngState,
  content: ContentBundle,
): CommandResult {
  if (!state.encounter || !state.activeMap) {
    return {
      state,
      rng,
      events: [],
      rejection: { rejected: true, reason: "WrongPhase", message: "No active encounter." },
    };
  }
  if (state.encounter.phase !== "HeroTeam") {
    return {
      state,
      rng,
      events: [],
      rejection: {
        rejected: true,
        reason: "WrongPhase",
        message: `Already in ${state.encounter.phase} phase.`,
      },
    };
  }

  const enemyPhaseResult = resolveEnemyPhase(state.activeMap, state.encounter, rng, content);

  let workingHeroes = enemyPhaseResult.heroes;
  const events: DomainEvent[] = [...enemyPhaseResult.events];

  const downedHeroIds = workingHeroes
    .filter((hero) => hero.status === "Downed")
    .map((hero) => hero.id)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  let workingRng = forkRng(rng, `death-saves:round-${state.encounter.roundNumber}`);
  for (const heroId of downedHeroIds) {
    const hero = workingHeroes.find((candidate) => candidate.id === heroId) as Hero;
    const outcome = resolveDeathSaveForHero(hero, workingHeroes, content, workingRng);
    workingRng = outcome.rng;
    events.push(...outcome.events);
    workingHeroes = workingHeroes.map((candidate) =>
      candidate.id === heroId ? outcome.hero : candidate,
    );

    if (outcome.hero.status === "Stabilized") {
      const picked = pickInjuryForHero(outcome.hero, content, workingRng);
      if (picked) {
        workingRng = picked.rng;
        const injuredHero = applyInjuryToHero(outcome.hero, picked.injury);
        workingHeroes = workingHeroes.map((candidate) =>
          candidate.id === heroId ? injuredHero : candidate,
        );
        events.push({ type: "InjuryApplied", heroId, injuryId: picked.injury.id });
      }
    }
  }

  const mapAfterRoundResolution = propagateFire(state.activeMap);

  const nextRoundHeroes = workingHeroes.map((hero) =>
    hero.status === "Active"
      ? { ...hero, actionsRemaining: content.combatDefaults.actionsPerHero }
      : { ...hero, actionsRemaining: 0 },
  );

  const nextEncounter: EncounterState = {
    phase: "HeroTeam",
    roundNumber: state.encounter.roundNumber + 1,
    heroes: nextRoundHeroes,
    enemies: enemyPhaseResult.enemies,
    siteId: state.encounter.siteId,
  };

  const outcome = applyExpeditionOutcome(state.expeditionOutcome, nextEncounter);
  events.push(...outcome.events);

  return {
    state: {
      ...state,
      activeMap: mapAfterRoundResolution,
      encounter: nextEncounter,
      expeditionOutcome: outcome.expeditionOutcome,
    },
    rng: workingRng,
    events,
  };
}
