import { resolveEnemyPhase } from "../enemyAi/resolveEnemyPhase.js";
import type { RngState } from "../rng/index.js";
import { propagateFire } from "../terrain/fireSpread.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { SimulationState } from "../types/simulationState.js";
import type { CommandResult } from "./types.js";

/**
 * Resolves the entire Enemy Phase and Round Resolution synchronously in one call — there is no
 * separate client-driven "EnemyPhaseComplete" command (docs/MILESTONE-01.md explicitly forbids
 * trusting one), so the whole enemy turn is server-computed deterministically here before handing
 * control back to the Hero Team Phase for the next round.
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
  const mapAfterRoundResolution = propagateFire(state.activeMap);

  const nextRoundHeroes = enemyPhaseResult.heroes.map((hero) =>
    hero.status === "Active"
      ? { ...hero, actionsRemaining: content.combatDefaults.actionsPerHero }
      : { ...hero, actionsRemaining: 0 },
  );

  return {
    state: {
      ...state,
      activeMap: mapAfterRoundResolution,
      encounter: {
        phase: "HeroTeam",
        roundNumber: state.encounter.roundNumber + 1,
        heroes: nextRoundHeroes,
        enemies: enemyPhaseResult.enemies,
      },
    },
    rng,
    events: enemyPhaseResult.events,
  };
}
