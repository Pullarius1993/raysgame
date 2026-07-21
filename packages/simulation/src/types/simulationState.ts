/**
 * Public shape is intentionally minimal for the Milestone 1 planning/scaffold PR.
 * Internal canonical domain state (map, heroes, phase, story arcs, etc.) is added
 * during Milestone 1 implementation; callers must treat the aggregate as opaque
 * and only interact with it through the packages/simulation public API.
 */
export type SimulationState = {
  readonly schemaVersion: 1;
  readonly internal: Readonly<Record<string, unknown>>;
};
