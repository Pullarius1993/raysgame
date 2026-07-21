import type { InjuryDef } from "@tdc/schemas";
import { type RngState, nextInt } from "../rng/index.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";

/**
 * Deterministic, uniform injury pick, preferring a body slot the hero doesn't already carry an
 * injury on (falls back to the full pool if every slot is already injured). No weighting scheme is
 * locked for injuries in docs/MILESTONE-01.md (unlike the trait draw in Slice 7), so a simple
 * uniform pick over a sorted, deduplicated-by-slot pool keeps this deterministic and simple.
 */
export function pickInjuryForHero(
  hero: Hero,
  content: ContentBundle,
  rng: RngState,
): { readonly injury: InjuryDef; readonly rng: RngState } | undefined {
  if (content.injuries.length === 0) return undefined;

  const injuredSlots = new Set(
    hero.injuryIds
      .map((injuryId) => content.injuries.find((candidate) => candidate.id === injuryId)?.bodySlot)
      .filter((slot): slot is string => slot !== undefined),
  );

  const sortedInjuries = [...content.injuries].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  );
  const eligible = sortedInjuries.filter((injury) => !injuredSlots.has(injury.bodySlot));
  const pool = eligible.length > 0 ? eligible : sortedInjuries;

  const draw = nextInt(rng, pool.length);
  return { injury: pool[draw.value] as InjuryDef, rng: draw.state };
}
