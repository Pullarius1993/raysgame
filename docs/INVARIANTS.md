# Simulation Invariants Checklist

Paste this checklist into implementation PR descriptions.

- [ ] `packages/simulation` remains framework-free.
- [ ] No `Math.random()` in canonical simulation.
- [ ] No wall-clock time determines canonical outcomes.
- [ ] No browser, rendering, filesystem, network, or database API is used by canonical reducers.
- [ ] Canonical numeric rules use integer/fixed-point math.
- [ ] Order-sensitive collections are explicitly sorted.
- [ ] RNG state is explicit, deterministic, and serializable.
- [ ] External content/data is validated and referentially linked before simulation use.
- [ ] Commands are validated before mutation.
- [ ] Reducers/handlers are pure and exhaustive.
- [ ] Cross-system consequences are expressed as domain events.
- [ ] Persisted snapshots/events include schema versions.
- [ ] Canonical serialization uses recursively stable/sorted keys.
- [ ] New behavior has deterministic tests.
- [ ] Milestone scope has not expanded without explicit approval.
