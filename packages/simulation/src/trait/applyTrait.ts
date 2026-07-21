import type { TraitDef } from "@tdc/schemas";
import type { Hero } from "../types/hero.js";

export function applyTraitToHero(hero: Hero, trait: TraitDef): Hero {
  const stats = { ...hero.stats };
  for (const modifier of trait.combatModifiers) {
    stats[modifier.type] = (stats[modifier.type] ?? 0) + modifier.value;
  }
  return { ...hero, stats, traitIds: [...hero.traitIds, trait.id] };
}
