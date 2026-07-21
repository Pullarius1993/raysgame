# Tactical Dynasty Chronicle

An isometric 2D turn-based tactical RPG with dynastic persistence: square-grid tactical combat,
a strategic overworld map, permanent injuries, weighted trait progression, and a generic story
engine (Advance / Stall / Regress / Escalate / Crisis / Resolve) intended to grow into dynasty and
multiplayer systems.

Start here:

1. `CLAUDE.md` — non-negotiable architecture rules and AI coding workflow.
2. `docs/TOOLING.md` — locked tooling decisions.
3. `docs/CONTRACTS.md`, `docs/PRNG.md`, `docs/PERSISTENCE.md` — public simulation contracts.
4. `docs/ARCHITECTURE.md`, `docs/MVP.md`, `docs/MILESTONE-01.md` — design + first prototype scope.
5. `docs/MILESTONE-01-PLAN.md` — **current status**: the scaffold/planning PR and the reviewed
   implementation plan for Milestone 1.
6. `docs/INVARIANTS.md`, `docs/ANTI-PATTERNS.md`, `docs/GLOSSARY.md`.

## Status

**Milestone 1 complete.** Deterministic tactical map generation, the Hero Team Phase action economy,
data-driven spell effects with per-terrain interaction, Enemy Phase AI, `HeroAttack`, hybrid death
saves, permanent injuries, an XP/leveling system driving a weighted trait draw, automatic story
outcome resolution (Advance/Stall/Regress), and save/load are all implemented and tested headlessly
(133 tests, zero rendering dependencies). See `docs/MILESTONE-01-PLAN.md` §6 for the full
slice-by-slice breakdown. No `apps/client` rendering exists yet — that's next, once a milestone
plan for it is scoped.

## Development

```bash
pnpm install
pnpm test        # vitest run
pnpm typecheck    # tsc --build
pnpm lint         # biome check .
```

## Repository layout

```text
apps/
  client/    # React Native (Skia/GL) isometric presentation layer — placeholder
  server/    # authoritative multiplayer server — placeholder
  tools/     # content/admin/debug tooling — placeholder

packages/
  simulation/    # pure, deterministic canonical game rules (RNG, Command/DomainEvent contracts)
  content/       # data-driven traits, injuries, archetypes, actions + content-linking pass
  schemas/       # Zod runtime validation for all content types
  protocol/      # client/server wire contracts
  persistence/   # snapshot/event serialization helpers
  test-support/  # fixed seeds, golden content bundle for tests
```
