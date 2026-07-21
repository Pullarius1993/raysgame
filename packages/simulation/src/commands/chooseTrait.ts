import type { RngState } from "../rng/index.js";
import { applyTraitToHero } from "../trait/index.js";
import type { ChooseTraitCommand } from "../types/command.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { SimulationState } from "../types/simulationState.js";
import type { CommandResult } from "./types.js";

export function handleChooseTrait(
  state: SimulationState,
  rng: RngState,
  command: ChooseTraitCommand,
  content: ContentBundle,
): CommandResult {
  const reject = (reason: "WrongPhase" | "UnknownEntity", message: string): CommandResult => ({
    state,
    rng,
    events: [],
    rejection: { rejected: true, reason, message },
  });

  if (!state.encounter) {
    return reject("WrongPhase", "No active encounter.");
  }

  const hero = state.encounter.heroes.find((candidate) => candidate.id === command.heroId);
  if (!hero) {
    return reject("UnknownEntity", `No hero with id "${command.heroId}" in the active encounter.`);
  }
  if (!hero.pendingTraitOfferIds.includes(command.traitId)) {
    return reject(
      "UnknownEntity",
      `Trait "${command.traitId}" was not offered to hero "${hero.id}".`,
    );
  }

  const trait = content.traits.find((candidate) => candidate.id === command.traitId);
  if (!trait) {
    throw new Error(`Content bundle is missing offered trait "${command.traitId}".`);
  }

  const offeredTraitIds = hero.pendingTraitOfferIds;
  const updatedHero = { ...applyTraitToHero(hero, trait), pendingTraitOfferIds: [] };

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
    events: [{ type: "TraitChosen", heroId: hero.id, traitId: trait.id, offeredTraitIds }],
  };
}
