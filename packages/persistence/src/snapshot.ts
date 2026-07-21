import {
  type RngState,
  type SimulationState,
  deserializeState,
  serializeState,
} from "@tdc/simulation";

export type SnapshotEnvelope = {
  readonly schemaVersion: 1;
  readonly takenAtChronicleTime: number;
  readonly payload: string;
};

/** Chronicle time is simulation-owned turn/tick metadata, never wall-clock time (see docs/ANTI-PATTERNS.md). */
export function takeSnapshot(
  state: SimulationState,
  rng: RngState,
  chronicleTime: number,
): SnapshotEnvelope {
  return {
    schemaVersion: 1,
    takenAtChronicleTime: chronicleTime,
    payload: serializeState(state, rng),
  };
}

export function restoreSnapshot(envelope: SnapshotEnvelope): {
  state: SimulationState;
  rng: RngState;
} {
  if (envelope.schemaVersion !== 1) {
    throw new Error(
      `Unsupported SnapshotEnvelope schemaVersion: ${String(envelope.schemaVersion)}`,
    );
  }
  return deserializeState(envelope.payload);
}
