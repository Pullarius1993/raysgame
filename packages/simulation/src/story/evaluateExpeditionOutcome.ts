import type { EncounterState } from "../types/encounter.js";
import type { ExpeditionOutcome } from "../types/simulationState.js";

/**
 * Milestone 1 has no explicit "CompleteExpedition" command in the locked catalog, so the outcome
 * is computed automatically from combat state whenever it becomes decisive:
 * - Advance: every enemy is Dead (full victory).
 * - Regress: every hero is Dead (total party wipe).
 * - Stall: no hero remains Active (party incapacitated -- Downed/Stabilized, not all dead) --
 *   the fight grinds to a halt without a clean win or loss.
 * Returns null while the outcome is still undecided.
 */
export function evaluateExpeditionOutcome(encounter: EncounterState): ExpeditionOutcome | null {
  if (encounter.enemies.length > 0 && encounter.enemies.every((enemy) => enemy.status === "Dead")) {
    return "Advance";
  }
  if (encounter.heroes.length > 0 && encounter.heroes.every((hero) => hero.status === "Dead")) {
    return "Regress";
  }
  if (encounter.heroes.length > 0 && encounter.heroes.every((hero) => hero.status !== "Active")) {
    return "Stall";
  }
  return null;
}
