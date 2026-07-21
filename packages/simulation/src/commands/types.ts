import type { RngState } from "../rng/index.js";
import type { DomainEvent } from "../types/domainEvent.js";
import type { CommandRejection } from "../types/rejection.js";
import type { SimulationState } from "../types/simulationState.js";

export type CommandResult = {
  readonly state: SimulationState;
  readonly events: readonly DomainEvent[];
  readonly rng: RngState;
  readonly rejection?: CommandRejection;
};
