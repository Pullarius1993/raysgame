import { canonicalStringify } from "./canonicalSerialize.js";
import { handleEndHeroTeamPhase } from "./commands/endHeroTeamPhase.js";
import { handleHeroMove } from "./commands/heroMove.js";
import { handleStartExpedition } from "./commands/startExpedition.js";
import { assertNever } from "./exhaustive.js";
import { type RngState, createRngFromSeed } from "./rng/index.js";
import type { Command } from "./types/command.js";
import type { ContentBundle } from "./types/contentBundle.js";
import type { DomainEvent } from "./types/domainEvent.js";
import type { CommandRejection } from "./types/rejection.js";
import type { SimulationState } from "./types/simulationState.js";

export function createInitialState(
  seed: string,
  _content: ContentBundle,
): { state: SimulationState; rng: RngState } {
  return {
    state: { schemaVersion: 1, activeMap: null, encounter: null },
    rng: createRngFromSeed(seed),
  };
}

/**
 * Milestone 1 planning/scaffold PR: reducer arms are stubbed to a deterministic
 * NotImplemented rejection so the exhaustive Command union and public contract
 * are locked before gameplay logic lands in the Milestone 1 implementation PR.
 */
export function applyCommand(
  state: SimulationState,
  rng: RngState,
  command: Command,
  content: ContentBundle,
): {
  state: SimulationState;
  events: readonly DomainEvent[];
  rng: RngState;
  rejection?: CommandRejection;
} {
  const notImplemented = (message: string): CommandRejection => ({
    rejected: true,
    reason: "NotImplemented",
    message,
  });

  switch (command.type) {
    case "StartExpedition":
      return handleStartExpedition(state, rng, command, content);
    case "HeroMove":
      return handleHeroMove(state, rng, command, content);
    case "HeroAttack":
      return {
        state,
        rng,
        events: [],
        rejection: notImplemented("HeroAttack not yet implemented"),
      };
    case "HeroUseAbility":
      return {
        state,
        rng,
        events: [],
        rejection: notImplemented("HeroUseAbility not yet implemented"),
      };
    case "HeroInteract":
      return {
        state,
        rng,
        events: [],
        rejection: notImplemented("HeroInteract not yet implemented"),
      };
    case "EndHeroTeamPhase":
      return handleEndHeroTeamPhase(state, rng);
    case "ChooseTrait":
      return {
        state,
        rng,
        events: [],
        rejection: notImplemented("ChooseTrait not yet implemented"),
      };
    default:
      return assertNever(command);
  }
}

type SerializedEnvelope = {
  readonly schemaVersion: 1;
  readonly state: SimulationState;
  readonly rng: RngState;
};

export function serializeState(state: SimulationState, rng: RngState): string {
  return canonicalStringify({ schemaVersion: 1, state, rng } satisfies SerializedEnvelope);
}

export function deserializeState(payload: string): { state: SimulationState; rng: RngState } {
  const parsed = JSON.parse(payload) as Partial<SerializedEnvelope>;
  if (parsed.schemaVersion !== 1) {
    throw new Error(`Unsupported SimulationState schemaVersion: ${String(parsed.schemaVersion)}`);
  }
  if (!parsed.state || !parsed.rng) {
    throw new Error("Invalid serialized SimulationState payload: missing state or rng");
  }
  return { state: parsed.state, rng: parsed.rng };
}
