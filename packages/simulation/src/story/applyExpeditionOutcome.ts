import type { DomainEvent } from "../types/domainEvent.js";
import type { EncounterState } from "../types/encounter.js";
import type { ExpeditionOutcome } from "../types/simulationState.js";
import { evaluateExpeditionOutcome } from "./evaluateExpeditionOutcome.js";

/** Idempotent: once an outcome is set it is never re-evaluated or overwritten. */
export function applyExpeditionOutcome(
  currentOutcome: ExpeditionOutcome | null,
  encounter: EncounterState,
): {
  readonly expeditionOutcome: ExpeditionOutcome | null;
  readonly events: readonly DomainEvent[];
} {
  if (currentOutcome !== null) {
    return { expeditionOutcome: currentOutcome, events: [] };
  }

  const outcome = evaluateExpeditionOutcome(encounter);
  if (!outcome) {
    return { expeditionOutcome: null, events: [] };
  }

  return {
    expeditionOutcome: outcome,
    events: [{ type: "StoryOutcomeSet", storyId: encounter.siteId, outcome }],
  };
}
