# Persistence and Versioning

## MVP Persistence

Milestone 1 may use:
- in-memory state during execution,
- JSON files for local snapshots,
- an append-only JSON event log for important domain events.

Production storage is deferred. Likely later candidates are SQLite for local/offline tooling and PostgreSQL for authoritative server persistence.

## Versioning Rules

Every persisted snapshot has a `schemaVersion`.

Every persisted domain event has:
- `schemaVersion`,
- stable event `type`,
- stable event/entity IDs where applicable.

Example:

```ts
type PersistedEventEnvelope = {
  schemaVersion: 1;
  eventId: string;
  type: DomainEvent["type"];
  payload: unknown;
};
```

## Migration Rule

Define explicit migration functions from one persisted schema version to the next, even when MVP begins at version 1.

Never silently reinterpret old data using a new schema.

## Immutable History

Never mutate or delete historical domain events to rewrite what happened.

Corrections occur by:
- appending compensating events, or
- producing a new canonical snapshot derived from the immutable history.

## Canonical Serialization

Deterministic comparisons and hashes must use recursively sorted object keys.

Do not assume raw `JSON.stringify()` insertion order is sufficient for canonical hashing or replay comparison.

RNG state is part of the canonical snapshot and must round-trip exactly.
