import type { TraitDef } from "@tdc/schemas";
import { computeHeroTags } from "../hero/heroTags.js";
import { type RngState, nextInt } from "../rng/index.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";

export type TraitDrawResult =
  | { readonly kind: "Drawn"; readonly traitIds: readonly string[] }
  | { readonly kind: "NoEligibleTraits" };

function isTraitEligible(trait: TraitDef, hero: Hero, heroTags: ReadonlySet<string>): boolean {
  const heldCount = hero.traitIds.filter((id) => id === trait.id).length;
  if (heldCount >= trait.maxStacks) return false;
  if (trait.exclusions.some((excludedTraitId) => hero.traitIds.includes(excludedTraitId)))
    return false;
  if (
    trait.requirements.length > 0 &&
    !trait.requirements.every((requirement) => heroTags.has(requirement))
  ) {
    return false;
  }
  return true;
}

function computeWeight(trait: TraitDef, heroTags: ReadonlySet<string>): number {
  const influenceTotal = trait.weightInfluences.reduce(
    (sum, influence) => sum + (heroTags.has(influence.conditionTag) ? influence.weightDelta : 0),
    0,
  );
  return Math.max(0, trait.baseWeight + influenceTotal);
}

/**
 * Weighted draw without replacement (docs/MILESTONE-01.md's "Trait Queue Entry" rule):
 * - >=3 eligible: draw exactly 3, weighted, distinct.
 * - 1-2 eligible: return all of them (no duplication, no backfill from unrelated pools).
 * - 0 eligible: NoEligibleTraits, a valid non-crashing outcome.
 */
export function drawTraitChoices(
  hero: Hero,
  content: ContentBundle,
  rng: RngState,
): { readonly result: TraitDrawResult; readonly rng: RngState } {
  const heroTags = computeHeroTags(hero, content);
  const eligible = content.traits
    .filter((trait) => isTraitEligible(trait, hero, heroTags))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  if (eligible.length === 0) {
    return { result: { kind: "NoEligibleTraits" }, rng };
  }

  const choiceCount = content.combatDefaults.traitDraw.choiceCount;
  if (eligible.length <= choiceCount) {
    return { result: { kind: "Drawn", traitIds: eligible.map((trait) => trait.id) }, rng };
  }

  let pool = eligible;
  let current = rng;
  const picked: string[] = [];

  for (let i = 0; i < choiceCount; i++) {
    const weights = pool.map((trait) => computeWeight(trait, heroTags));
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

    let chosenIndex: number;
    if (totalWeight <= 0) {
      const draw = nextInt(current, pool.length);
      current = draw.state;
      chosenIndex = draw.value;
    } else {
      const draw = nextInt(current, totalWeight);
      current = draw.state;
      let cumulative = 0;
      chosenIndex = pool.length - 1;
      for (let j = 0; j < pool.length; j++) {
        cumulative += weights[j] as number;
        if (draw.value < cumulative) {
          chosenIndex = j;
          break;
        }
      }
    }

    const chosen = pool[chosenIndex] as TraitDef;
    picked.push(chosen.id);
    pool = pool.filter((_, index) => index !== chosenIndex);
  }

  return { result: { kind: "Drawn", traitIds: picked }, rng: current };
}
