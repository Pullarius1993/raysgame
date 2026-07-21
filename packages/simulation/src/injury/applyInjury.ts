import type { InjuryDef } from "@tdc/schemas";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";

/**
 * Applies a permanent injury's mechanical consequences: stat deltas onto the hero's stat bag
 * (docs/CORE-DESIGN-INVARIANTS: "injuries should create history and alternate build opportunities,
 * not only permanent degradation" -- negative deltas are expected, no clamping). disabledActions/
 * disabledEquipmentSlots are derived on demand from injuryIds rather than duplicated onto Hero.
 */
export function applyInjuryToHero(hero: Hero, injury: InjuryDef): Hero {
  const stats = { ...hero.stats };
  for (const modifier of injury.statModifiers) {
    stats[modifier.stat] = (stats[modifier.stat] ?? 0) + modifier.delta;
  }
  return { ...hero, stats, injuryIds: [...hero.injuryIds, injury.id] };
}

export function isActionDisabledByInjury(
  hero: Hero,
  actionId: string,
  content: ContentBundle,
): boolean {
  return hero.injuryIds.some((injuryId) => {
    const injury = content.injuries.find((candidate) => candidate.id === injuryId);
    return injury ? injury.disabledActions.includes(actionId) : false;
  });
}
