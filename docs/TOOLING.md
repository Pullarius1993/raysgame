# Tooling Decisions

These decisions are locked for the initial implementation unless a documented blocking issue is found.

- **Runtime:** Node.js 22 LTS
- **Package manager:** pnpm 10 with workspaces
- **Module system:** ESM
- **TypeScript:** strict mode enabled; `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, and `useUnknownInCatchVariables`
- **Schema validation:** Zod
- **Unit/integration testing:** Vitest
- **Property-based testing:** fast-check
- **Formatting/linting:** Biome
- **Build tooling:** tsup for libraries unless a package has a stronger reason to use another tool
- **Deterministic PRNG:** xoshiro128** implemented in `packages/simulation`, seeded explicitly and serialized with canonical state
- **Serialization:** JSON-compatible canonical snapshots for MVP; version every persisted schema
- **Numeric policy:** integer/fixed-point canonical math only; no `Math.random()` or wall-clock reads inside simulation logic
- **Client framework:** intentionally not locked yet; the client must remain non-authoritative and consume shared protocol/simulation outputs

- **Canonical serialization:** recursively sort object keys before deterministic hashing/replay comparison; do not rely on raw `JSON.stringify` insertion order
- **PRNG unsigned rule:** xoshiro128** state transitions and outputs must be normalized with unsigned 32-bit semantics (`>>> 0`)

- **Combat constants:** all Milestone 1 combat/death-save tuning values live in `packages/content/src/combatDefaults.ts` (or a single equivalently named validated data file). Magic numbers may not be scattered through simulation reducers.
