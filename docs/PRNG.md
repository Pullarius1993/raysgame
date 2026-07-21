# Deterministic PRNG Strategy

## Algorithm

Use a pure TypeScript implementation of **xoshiro128\*\*** inside `packages/simulation`.

JavaScript bitwise operations use signed 32-bit semantics, so every state transition and output must be explicitly normalized to unsigned 32-bit values with `>>> 0`.

`Math.random()` is forbidden in canonical simulation code.

## Root Seed

The public API accepts a string seed for usability. Hash the string exactly once with a documented, stable algorithm to derive the initial 128-bit xoshiro state.

The seed-to-state algorithm is part of the persistence contract. Changing it requires a schema/version migration.

## Streams and Forks

Random domains must not accidentally influence one another because an unrelated system consumed an extra random number.

Provide deterministic named substreams/forks, for example:

```ts
rng.fork("world-generation");
rng.fork("combat");
rng.fork("trait-draw");
rng.fork(`story:${storyId}`);
```

Fork derivation must depend only on stable identifiers and parent/root seed material, never on wall-clock time or object insertion order.

## Serialization

Persist enough state to reproduce the next output of every canonical active stream.

For MVP this may be:
- root seed material,
- named stream states,
- each stream's four unsigned 32-bit xoshiro words.

## Replay Invariant

Given:
- identical content version,
- identical initial seed,
- identical initial state,
- identical ordered command sequence,

the simulation must produce an identical canonical event stream byte-for-byte after stable canonical serialization.

## Required Tests

- `same_commands_and_seed_generate_same_events`
- `rng_state_is_serialized_and_restored`
- `xoshiro_output_uses_unsigned_32_bit_semantics`
- `forked_rng_streams_are_deterministic`
- `unrelated_rng_stream_consumption_does_not_change_other_streams`
