import type { RngState } from "../rng/index.js";
import { drawTraitChoices } from "../trait/index.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { DomainEvent } from "../types/domainEvent.js";
import type { Hero } from "../types/hero.js";

/**
 * Awards xp to a hero and levels them up (possibly multiple times from one large award) against
 * the flat combatDefaults.leveling.xpPerLevel threshold. Each level-up triggers the weighted trait
 * draw and stores the offer on the hero for a later ChooseTrait command; a later, unresolved offer
 * overwrites an earlier one (no offer queue in Milestone 1).
 */
export function awardXpToHero(
  hero: Hero,
  amount: number,
  content: ContentBundle,
  rng: RngState,
): { readonly hero: Hero; readonly rng: RngState; readonly events: readonly DomainEvent[] } {
  let workingHero: Hero = { ...hero, xp: hero.xp + amount };
  let workingRng = rng;
  const events: DomainEvent[] = [
    { type: "XpAwarded", heroId: hero.id, amount, totalXp: workingHero.xp },
  ];

  const threshold = content.combatDefaults.leveling.xpPerLevel;
  while (workingHero.xp >= threshold) {
    workingHero = { ...workingHero, xp: workingHero.xp - threshold, level: workingHero.level + 1 };
    events.push({ type: "HeroLeveledUp", heroId: workingHero.id, newLevel: workingHero.level });

    const draw = drawTraitChoices(workingHero, content, workingRng);
    workingRng = draw.rng;
    if (draw.result.kind === "Drawn") {
      workingHero = { ...workingHero, pendingTraitOfferIds: draw.result.traitIds };
    }
  }

  return { hero: workingHero, rng: workingRng, events };
}
