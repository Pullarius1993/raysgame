import type { EncounterState } from "./encounter.js";
import type { TacticalMap } from "./tile.js";

/**
 * Extended with each Milestone 1 vertical slice. Callers must treat the aggregate as opaque and
 * only interact with it through the packages/simulation public API (createInitialState/applyCommand
 * /serializeState/deserializeState) rather than reaching into fields directly.
 */
export type SimulationState = {
  readonly schemaVersion: 1;
  readonly activeMap: TacticalMap | null;
  readonly encounter: EncounterState | null;
};
