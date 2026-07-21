import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";

/**
 * Tags used to gate trait requirements/weighting: the hero's archetype plus any
 * grantedTraitPoolTags from injuries they carry -- this is the concrete mechanism behind "injuries
 * create alternate build opportunities" (docs/CLAUDE.md core design invariant).
 */
export function computeHeroTags(hero: Hero, content: ContentBundle): ReadonlySet<string> {
  const tags = new Set<string>([`archetype:${hero.archetypeId}`]);
  for (const injuryId of hero.injuryIds) {
    const injury = content.injuries.find((candidate) => candidate.id === injuryId);
    for (const tag of injury?.grantedTraitPoolTags ?? []) {
      tags.add(tag);
    }
  }
  return tags;
}
