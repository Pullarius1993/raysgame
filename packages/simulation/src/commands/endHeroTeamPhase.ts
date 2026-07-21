import type { RngState } from "../rng/index.js";
import type { SimulationState } from "../types/simulationState.js";
import type { CommandResult } from "./types.js";

export function handleEndHeroTeamPhase(state: SimulationState, rng: RngState): CommandResult {
  if (!state.encounter) {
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

  return {
    state: { ...state, encounter: { ...state.encounter, phase: "EnemyPhase" } },
    rng,
    events: [],
  };
}
