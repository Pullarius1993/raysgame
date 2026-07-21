# CLAUDE.md

## Project Intent

Build a TypeScript-first persistent multiplayer tactical dynasty RPG. The simulation is the center of gravity. The mobile client is a presentation/input layer and must never own canonical persistent outcomes.

## Non-Negotiable Architecture Rules

1. `packages/simulation` is pure, deterministic, and framework-free.
2. Canonical simulation must not depend on browser APIs, rendering libraries, mobile APIs, databases, sockets, wall-clock time, frame time, or `Math.random()`.
3. Same prior state + ordered commands + content + RNG state must produce the same domain events and resulting state.
4. Use integer or fixed-point canonical math.
5. Sort IDs/keys before any iteration where order can affect outcomes.
6. All external data is runtime-validated with Zod before entering canonical simulation.
7. Commands and domain events use discriminated unions and exhaustive handling.
8. Combat emits domain events. Combat does not directly reach into dynasty, story, organization, or persistence internals.
9. Persist snapshots plus important append-only domain events. Version persisted schemas.
10. Implement one milestone at a time. Do not scope-creep into later systems.
11. Canonical serialization must use stable, recursively sorted object keys before hashing, replay comparison, or deterministic snapshot comparison.
12. xoshiro128** state/output handling must use unsigned 32-bit semantics explicitly (for example `>>> 0`) because JavaScript bitwise operations use signed 32-bit integers.

## First Task Rule

The first coding task is planning-only.

Before writing gameplay code:
- inspect or create the pnpm monorepo structure,
- confirm package boundaries,
- produce the Milestone 1 implementation plan,
- define command and domain-event unions,
- define the seeded xoshiro128** RNG API and serializable state,
- define Zod-backed trait and injury schemas,
- define the test strategy,
- and present the plan for review.

Do not implement gameplay until that plan is approved.

## Repository Shape

```text
apps/
  client/
  server/
  tools/

packages/
  simulation/
  content/
  schemas/
  protocol/
  persistence/
  test-support/

docs/
  ARCHITECTURE.md
  MVP.md
  MILESTONE-01.md
  MILESTONE-02.md
  MILESTONE-03.md
  MILESTONE-04.md
  MILESTONE-05.md
  MILESTONE-06.md
  MILESTONE-07.md
  MILESTONE-08.md
  MILESTONE-09.md
```

## Core Design Invariants

- Heroes have one life.
- The world remembers.
- Players adventure together and can scheme against one another.
- Major hostile player actions must create meaningful counterplay.
- Rival actions may create danger and persistent consequences but may not silently erase months of another player's progress through one background roll.
- Important characters simulate more frequently than minor characters.
- Hero builds are influenced, not perfectly planned.
- Injuries should create history and alternate build opportunities, not only permanent degradation.
- The engine is data-driven; avoid hard-coded lore inside core rules.


## Content Linking / Referential Integrity

Zod validation is only the first validation layer. After all content files are shape-validated, run a mandatory content-linking pass before the game or tests may proceed.

The linking pass must fail loudly on unresolved references, including but not limited to:

- unknown `bodySlot` IDs,
- unknown trait `category` IDs,
- unknown `grantedActions` or `disabledActions`,
- unknown `resourceId` references,
- unknown `stat` identifiers,
- unknown archetype, trait, injury, story, encounter, item, or organization references.

Do not silently ignore, coerce, or auto-create missing references. Content must be rejected with actionable error messages that identify the source file/entity and unresolved target ID.

## Key Engineering Boundary

```text
Combat produces:
  CharacterDied
  CharacterSaved
  InjuryApplied
  EnemyDefeated
  RelicRecovered
  LocationSecured

Other systems react:
  Relationships
  Dynasties
  Stories
  Organizations
  Chronicle History
```

Never replace this with direct cross-module mutation.


## AI Coding Group Workflow

### First PR: Planning and Scaffold Only

The first PR may:
- create the pnpm monorepo scaffold,
- configure strict TypeScript, Vitest, fast-check, Zod, and Biome,
- establish package boundaries,
- define public Command/Event/Content/RNG contracts,
- define the xoshiro128** API,
- define Trait/Injury schemas and content-linking contracts,
- write the detailed Milestone 1 implementation plan.

It must not implement gameplay.

### Subsequent PR Rules

- Prefer small vertical slices that make named acceptance tests pass.
- Every behavior change adds or updates deterministic tests.
- Keep `packages/simulation` free of side effects.
- When in doubt, emit a domain event instead of mutating another subsystem directly.
- Do not introduce later-milestone systems without explicit approval.
- PR descriptions should include the checklist from `docs/INVARIANTS.md`.

### Forbidden in `packages/simulation`

- `Math.random()`
- wall-clock-dependent outcomes
- unsorted order-sensitive collection iteration
- browser/platform APIs
- filesystem/network/database calls
- rendering or client-framework dependencies
- direct content-file imports

## Tooling

See `docs/TOOLING.md`.

Also read:
- `docs/CONTRACTS.md`
- `docs/PRNG.md`
- `docs/PERSISTENCE.md`
- `docs/INVARIANTS.md`
- `docs/ANTI-PATTERNS.md`
- `docs/GLOSSARY.md`

## Current Scope

Implement only Milestone 1 unless explicitly instructed otherwise.
