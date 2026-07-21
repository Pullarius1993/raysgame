import type { Command, DomainEvent } from "@tdc/simulation";

/**
 * Wire-level envelopes for a future authoritative client/server transport.
 * Multiplayer transport itself is out of scope for Milestone 1 (see docs/MVP.md);
 * this package only fixes the shape so later milestones do not redesign it ad hoc.
 */
export type PersistedEventEnvelope = {
  readonly schemaVersion: 1;
  readonly eventId: string;
  readonly type: DomainEvent["type"];
  readonly payload: DomainEvent;
};

export type ClientCommandEnvelope = {
  readonly schemaVersion: 1;
  readonly commandId: string;
  readonly command: Command;
};
