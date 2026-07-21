import { manhattanDistance } from "../manhattanDistance.js";
import type { RngState } from "../rng/index.js";
import {
  destroyCoverTile,
  extinguishTile,
  igniteTile,
  triggerHazardTile,
} from "../terrain/terrainEffects.js";
import { tileAt, withTileUpdated } from "../terrain/tileMutation.js";
import type { HeroInteractCommand } from "../types/command.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { AbilityEffectAppliedEvent } from "../types/domainEvent.js";
import type { SimulationState } from "../types/simulationState.js";
import type { CommandResult } from "./types.js";

const INTERACTION_HANDLERS = {
  destroyCover: { apply: destroyCoverTile, effect: "DestroyCover" as const },
  triggerHazard: { apply: triggerHazardTile, effect: "TriggerHazard" as const },
  igniteFlammable: { apply: igniteTile, effect: "Ignite" as const },
  extinguishFire: { apply: extinguishTile, effect: "Extinguish" as const },
};

type InteractionId = keyof typeof INTERACTION_HANDLERS;

/**
 * Direct (non-magical) environmental interaction: reuses the same terrain-mutation primitives as
 * HeroUseAbility's spell effects, matching Milestone 1's three environmental interactions
 * (destructible cover, collapsing/hazard floor, fire ignition/extinguishing).
 */
export function handleHeroInteract(
  state: SimulationState,
  rng: RngState,
  command: HeroInteractCommand,
  content: ContentBundle,
): CommandResult {
  const reject = (
    reason: "WrongPhase" | "UnknownEntity" | "NoActionsRemaining" | "OutOfRange",
    message: string,
  ): CommandResult => ({ state, rng, events: [], rejection: { rejected: true, reason, message } });

  if (!state.encounter || !state.activeMap) {
    return reject("WrongPhase", "No active expedition/encounter.");
  }
  if (state.encounter.phase !== "HeroTeam") {
    return reject(
      "WrongPhase",
      `HeroInteract is only legal during the HeroTeam phase, current phase is ${state.encounter.phase}.`,
    );
  }

  const hero = state.encounter.heroes.find((candidate) => candidate.id === command.heroId);
  if (!hero) {
    return reject("UnknownEntity", `No hero with id "${command.heroId}" in the active encounter.`);
  }
  if (hero.status !== "Active") {
    return reject("NoActionsRemaining", `Hero "${hero.id}" is ${hero.status} and cannot act.`);
  }
  if (hero.actionsRemaining < 1) {
    return reject("NoActionsRemaining", `Hero "${hero.id}" has no actions remaining this phase.`);
  }

  const interactAction = content.actions.find((candidate) => candidate.id === "basicInteract");
  if (!interactAction) {
    throw new Error('Content bundle is missing the required "basicInteract" action definition.');
  }

  const distance = manhattanDistance(hero.position, command.targetTile);
  if (distance > interactAction.range) {
    return reject(
      "OutOfRange",
      `Target is farther than the ${interactAction.range}-tile interact range.`,
    );
  }

  const handler = (
    INTERACTION_HANDLERS as Record<string, (typeof INTERACTION_HANDLERS)[InteractionId] | undefined>
  )[command.interactionId];
  if (!handler) {
    return reject("UnknownEntity", `Unknown interactionId "${command.interactionId}".`);
  }

  const tile = tileAt(state.activeMap, command.targetTile);
  if (!tile) {
    return reject("UnknownEntity", "Target tile is outside the map bounds.");
  }

  const outcome = handler.apply(tile);
  if (!outcome.applied) {
    return reject(
      "UnknownEntity",
      `Interaction "${command.interactionId}" has nothing to act on at that tile.`,
    );
  }

  const updatedMap = withTileUpdated(state.activeMap, command.targetTile, outcome.updatedTile);
  const updatedHeroes = state.encounter.heroes.map((candidate) =>
    candidate.id === hero.id
      ? {
          ...candidate,
          actionsRemaining: candidate.actionsRemaining - interactAction.actionPointCost,
        }
      : candidate,
  );

  const event: AbilityEffectAppliedEvent = {
    type: "AbilityEffectApplied",
    heroId: hero.id,
    actionId: interactAction.id,
    effect: handler.effect,
    tile: command.targetTile,
  };

  return {
    state: {
      ...state,
      activeMap: updatedMap,
      encounter: { ...state.encounter, heroes: updatedHeroes },
    },
    rng,
    events: [event],
  };
}
