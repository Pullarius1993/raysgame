import { manhattanDistance } from "../manhattanDistance.js";
import { reachableTiles } from "../pathfinding/reachableTiles.js";
import type { RngState } from "../rng/index.js";
import { tileCoordKey } from "../tileCoordKey.js";
import type { HeroMoveCommand } from "../types/command.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";
import type { SimulationState } from "../types/simulationState.js";
import type { CommandResult } from "./types.js";

export function handleHeroMove(
  state: SimulationState,
  rng: RngState,
  command: HeroMoveCommand,
  content: ContentBundle,
): CommandResult {
  const reject = (
    reason:
      | "WrongPhase"
      | "UnknownEntity"
      | "NoActionsRemaining"
      | "OutOfRange"
      | "UnreachableTile",
    message: string,
  ): CommandResult => ({
    state,
    rng,
    events: [],
    rejection: { rejected: true, reason, message },
  });

  if (!state.encounter || !state.activeMap) {
    return reject("WrongPhase", "No active expedition/encounter.");
  }
  if (state.encounter.phase !== "HeroTeam") {
    return reject(
      "WrongPhase",
      `HeroMove is only legal during the HeroTeam phase, current phase is ${state.encounter.phase}.`,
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

  const moveAction = content.actions.find((action) => action.id === "move");
  if (!moveAction) {
    throw new Error('Content bundle is missing the required "move" action definition.');
  }

  const otherHeroPositions = new Set(
    state.encounter.heroes
      .filter((candidate) => candidate.id !== hero.id)
      .map((candidate) => tileCoordKey(candidate.position)),
  );
  const reachable = reachableTiles(
    state.activeMap,
    otherHeroPositions,
    hero.position,
    moveAction.range,
  );
  const destinationKey = tileCoordKey(command.destination);

  if (!reachable.has(destinationKey)) {
    if (manhattanDistance(hero.position, command.destination) > moveAction.range) {
      return reject(
        "OutOfRange",
        `Destination is farther than the ${moveAction.range}-tile move range.`,
      );
    }
    return reject("UnreachableTile", "Destination is blocked by terrain or another hero.");
  }

  const updatedHero: Hero = {
    ...hero,
    position: command.destination,
    actionsRemaining: hero.actionsRemaining - moveAction.actionPointCost,
  };

  return {
    state: {
      ...state,
      encounter: {
        ...state.encounter,
        heroes: state.encounter.heroes.map((candidate) =>
          candidate.id === hero.id ? updatedHero : candidate,
        ),
      },
    },
    rng,
    events: [
      {
        type: "HeroMoved",
        heroId: hero.id,
        from: hero.position,
        to: command.destination,
        actionsSpent: moveAction.actionPointCost,
      },
    ],
  };
}
