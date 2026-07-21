import { generateTacticalMap } from "../mapGeneration/index.js";
import { type RngState, forkRng } from "../rng/index.js";
import type { StartExpeditionCommand } from "../types/command.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { SimulationState } from "../types/simulationState.js";
import type { CommandResult } from "./types.js";

export function handleStartExpedition(
  state: SimulationState,
  rng: RngState,
  command: StartExpeditionCommand,
  content: ContentBundle,
): CommandResult {
  if (state.activeMap !== null) {
    return {
      state,
      rng,
      events: [],
      rejection: {
        rejected: true,
        reason: "WrongPhase",
        message: "An expedition is already active; end it before starting another.",
      },
    };
  }

  const mapRng = forkRng(rng, `world-generation:${command.siteId}`);
  const { map, rng: rngAfterMap } = generateTacticalMap(
    mapRng,
    content.combatDefaults.mapGeneration,
  );

  return {
    state: { ...state, activeMap: map },
    rng: rngAfterMap,
    events: [
      {
        type: "MapGenerated",
        seed: command.siteId,
        width: map.width,
        height: map.height,
        tiles: map.tiles,
      },
    ],
  };
}
