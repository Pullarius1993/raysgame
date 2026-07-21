import type { EncounterState } from "./encounter.js";
import type { TacticalMap } from "./tile.js";

export type ExpeditionOutcome = "Advance" | "Stall" | "Regress";

/**
 * Extended with each Milestone 1 vertical slice. Callers must treat the aggregate as opaque and
 * only interact with it through the packages/simulation public API (createInitialState/applyCommand
 * /serializeState/deserializeState) rather than reaching into fields directly.
 */
export type SimulationState = {
  readonly schemaVersion: 1;
  readonly activeMap: TacticalMap | null;
  readonly encounter: EncounterState | null;
  /** Set once, automatically, the first time combat resolves decisively; never re-evaluated afterward. */
  readonly expeditionOutcome: ExpeditionOutcome | null;
};
