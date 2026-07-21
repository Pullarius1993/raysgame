import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";

/** An action is available to a hero if their archetype starts with it, or a trait they hold grants it. */
export function isActionGrantedToHero(
  hero: Hero,
  actionId: string,
  content: ContentBundle,
): boolean {
  const archetype = content.archetypes.find((candidate) => candidate.id === hero.archetypeId);
  if (archetype?.startingActions.includes(actionId)) return true;

  return hero.traitIds.some((traitId) => {
    const trait = content.traits.find((candidate) => candidate.id === traitId);
    return trait ? trait.grantedActions.includes(actionId) : false;
  });
}
