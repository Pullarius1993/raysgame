# Milestone 1 Implementation Plan

Status: **COMPLETE**. All 10 vertical slices in §6 are implemented and tested (133/133 tests
passing, clean lint, clean typecheck). §1-§5 below are the original scaffold-PR plan as reviewed;
§6 tracks what actually shipped slice by slice, including scope changes made along the way
(trait draws moved from a stabilization trigger to an XP/leveling system per direction mid-build).

## 1. What this PR contains

- pnpm workspace with 6 packages (`schemas`, `simulation`, `content`, `protocol`, `persistence`,
  `test-support`) and 3 placeholder app boundaries (`client`, `server`, `tools`).
- Strict TypeScript (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`,
  `useUnknownInCatchVariables`), Biome, Vitest wired at the root and passing.
- Zod schemas for `Trait`, `Injury`, `Archetype`, `Action`, `Resource`, `Stat`, `BodySlot`,
  `CombatDefaults`, and the composed `ContentBundle`, matching `docs/MILESTONE-01.md` exactly.
- A fully working, tested **xoshiro128\*\*** RNG (`packages/simulation/src/rng`): seed hashing
  (fnv1a32 → splitmix32 word expansion), unsigned-32-bit stepping, deterministic named forks,
  serialize/deserialize. This is infrastructure, not gameplay, so it's implemented (not just typed)
  in this PR — see `docs/PRNG.md`, which lists it as a required planning-PR deliverable.
- Canonical, recursively-key-sorted serialization (`canonicalStringify`) used by `serializeState` /
  `deserializeState` and by `packages/persistence`'s snapshot envelope.
- The full public `Command` (7 variants) and `DomainEvent` (10 variants) discriminated unions from
  `docs/CONTRACTS.md` / `docs/MILESTONE-01.md`, plus a finalized `CommandRejection` shape (see §4).
- `createInitialState` / `serializeState` / `deserializeState` are implemented for real.
  `applyCommand` is an **exhaustive stub**: every command variant type-checks and returns
  `{ state, rng, events: [], rejection: { reason: "NotImplemented" } }` unchanged. The `switch`
  ends in `assertNever`, so adding/removing a Command variant is a compile error until every
  consumer (today: just this stub) is updated — this is the exhaustiveness contract MILESTONE-02+
  work will build on.
- `packages/content` golden fixtures: 4 archetypes, 6 traits, **5 injuries** (meets the MVP
  "≥5 injury definitions" bar), 7 actions, 1 resource, 5 stats, 6 body slots, and
  `combatDefaults.ts` carrying every MILESTONE-01 locked tuning number (grid, party size, action
  economy, death-save table, trait-draw choice count).
- The mandatory content-linking pass (`lintContentBundle`): rejects unknown `bodySlot`, trait
  `category`, `grantedActions`/`disabledActions`, and `resourceId`/`stat` references, with an error
  that names both the offending entity id and the unresolved reference.
- 23 passing Vitest tests, all infrastructure-level (RNG, canonical serialization, content linking,
  API stub exhaustiveness/round-trip) — no gameplay behavior tests yet, since there's no gameplay
  reducer to test.

## 2. Package boundaries (confirmed)

Matches `CLAUDE.md`'s Repository Shape exactly. Dependency direction:

```text
schemas  <-  simulation  <-  protocol
   ^             ^        <-  persistence
   |             |        <-  test-support
content  -------/
```

`packages/content` depends only on `@tdc/schemas` (never on `@tdc/simulation`), so content stays
injectable rather than imported directly by the simulation core, per the anti-pattern list.
`apps/client`, `apps/server`, `apps/tools` are empty placeholders (package.json + README) — no
app code lands until this plan is approved and Milestone 1's acceptance suite passes headlessly.

## 3. Client tech decision (recorded, not yet built)

Per your direction: **React Native with a Skia/GL-based isometric square-tile renderer** for
`apps/client`. The tactical grid stays a logical square grid in `packages/simulation` (per
MILESTONE-01's locked `grid: "Square"`); isometric projection is a pure rendering-layer transform
in the client and never affects simulation coordinates, range checks, or LOS. Nothing is scaffolded
in `apps/client` yet — building a renderer against an unapproved/likely-to-move simulation contract
would mean redoing it. This starts once Milestone 1's simulation is implemented and its acceptance
tests are green.

## 4. Command rejection representation (finalized)

`docs/CONTRACTS.md` left this open for the planning PR to decide:

```ts
type CommandRejectionReason =
  | "NoActionsRemaining" | "UnreachableTile" | "OutOfRange"
  | "WrongPhase" | "UnknownEntity" | "NotImplemented";

type CommandRejection = { rejected: true; reason: CommandRejectionReason; message: string };
```

`applyCommand` returns an optional `rejection` field alongside `state`/`events`/`rng` rather than
throwing, so callers (server, tests, tools) get a typed, serializable outcome and rejected commands
never partially mutate state — the returned `state`/`rng` are always the pre-command values.

## 5. Open design choices (resolved)

- **Trait categories**: kept the fixed registry (`packages/content/src/data/categories.ts`:
  Combat/Utility/Social/Survival/Leadership/Physical), linter-checked.
- **Tactical map size**: 12×12, data-driven via `combatDefaults.mapGeneration` (see slice 1 below).
- **Three environmental interactions**: fire spread, destructible cover, collapsing/hazard floor
  tile. Placement is generated in slice 1; propagation/trigger behavior lands in slice 3.

## 6. Milestone 1 implementation plan (progress tracked here)

Vertical slices, each landing with its own tests from the required-tests list in
`docs/MILESTONE-01.md`:

1. **Deterministic map generation** — DONE. Square grid (12×12, `combatDefaults.mapGeneration`),
   perimeter walls, connectivity-guarded interior walls and cover objects (BFS reachability check
   reverts any placement that would disconnect the floor graph), one flammable patch, one
   collapsing-floor tile. `StartExpedition` forks the rng as `world-generation:<siteId>`, generates
   the map, stores it on `SimulationState.activeMap`, and emits `MapGenerated` with the full tile
   grid. Rejects a second `StartExpedition` while a map is already active (`WrongPhase`).
   Tests landed: `same_seed_generates_same_map` (same seed+siteId → identical grid),
   `property_map_is_always_connected` (100-run fast-check property over random seeds), plus
   perimeter/feature-count/rejection coverage. 33/33 tests passing repo-wide.
2. **Hero Team Phase core loop** — DONE. `StartExpeditionCommand` now carries
   `heroes: { id, archetypeId }[]` instead of bare `heroIds` (M1 has no persistent hero
   roster/creation system yet, so the command has to carry enough to instantiate heroes from
   `content.archetypes`). `SimulationState.encounter` tracks `phase` ("HeroTeam"/"EnemyPhase"),
   `roundNumber`, and `heroes[]` (position, HP, `actionsRemaining`, status). Heroes spawn
   deterministically on the first N passable map tiles in scan order — no rng consumed. `HeroMove`
   reads the `"move"` action's cost/range from `content.actions` (data-driven, not hardcoded), does
   BFS reachability over passable+unoccupied tiles (`OutOfRange` vs `UnreachableTile` distinguished
   by raw Manhattan distance), and consumes exactly 1 action. Heroes can act in any order — no
   enforced turn order, so interleaving is free. `EndHeroTeamPhase` flips to `EnemyPhase`, after
   which `HeroMove` is rejected (`WrongPhase`); enemy behavior itself is Slice 4.
   Tests landed: `hero_cannot_spend_more_than_two_actions`, `team_phase_allows_interleaved_hero_actions`,
   `interleaved_actions_from_multiple_heroes_in_one_phase`,
   `command_rejected_when_hero_has_no_actions_left`, plus range/occupancy/phase-transition coverage.
   39/39 tests passing repo-wide.
3. **Spell effects + environmental interactions** — DONE (scope extended per direction: spell
   effects must be custom per spell and interact differently with different terrain). Added a
   data-driven effect-primitive vocabulary instead of a single hardcoded "deal damage" formula:
   `ActionDef.effects: SpellEffect[]` (`Damage`, `Heal`, `Ignite`, `Extinguish`, `DestroyCover`,
   `TriggerHazard`), validated by `@tdc/schemas`. `packages/simulation` resolves effects with one
   exhaustive, spell-agnostic switch (`assertNever`-checked); a spell "feels custom" purely because
   its content data picks a different combination — e.g. Ember Bolt (Damage+Ignite) only ignites
   Flammable tiles, Frost Shard (Damage+Extinguish) only affects Fire tiles, Stone Breaker
   (Damage+DestroyCover) only destroys destructible cover, Earthquake Stomp (Damage+TriggerHazard)
   only collapses a weakened floor tile — same engine code, different terrain outcome per spell. A
   terrain-mismatched effect silently no-ops rather than failing the whole cast (Damage/Heal still
   land). `HeroUseAbility` validates phase/hero/action-granted-by-archetype/range/LOS
   (`hasLineOfSight`, Bresenham, blocked by Wall/Cover) before resolving effects. `HeroInteract`
   reuses the exact same terrain-mutation primitives for non-magical interaction (kick open cover,
   trigger a hazard, ignite/extinguish by hand) — this *is* Milestone 1's three environmental
   interactions (destructible cover, collapsing/hazard floor, fire). Added a new domain event,
   `AbilityEffectApplied` (one per resolved effect, structured per effect kind), extending the
   originally-locked 10-event catalog — flagged here per the same precedent as Slice 1's
   `MapGenerated.tiles` extension. `propagateFire` is a standalone, pure, deterministic fire-spread
   function (existing Fire burns out, adjacent Flammable ignites) — not yet wired into automatic
   per-round ticking, since that belongs to the round-resolution pipeline Slice 4 builds.
   `HeroAttack` (basic weapon attack) is deferred to Slice 4: it needs a valid enemy target type
   that doesn't exist yet, and attacking other heroes isn't a sensible stand-in for a co-op game.
   Tests landed: `environmental_fire_spread_is_deterministic`, terrain-primitive unit tests,
   line-of-sight tests, and integration tests proving each spell's terrain-dependent outcome
   (ignite-vs-no-op, extinguish-vs-no-op, destroy-cover-vs-no-op, trigger-hazard-vs-no-op) plus
   the equivalent HeroInteract coverage. 64/64 tests passing repo-wide.
4. **Enemy Phase AI + HeroAttack + round resolution** — DONE. Key design resolution: there is no
   client-driven "EnemyPhaseComplete" command (docs/MILESTONE-01.md explicitly forbids trusting
   one), so `EndHeroTeamPhase` now resolves the entire Enemy Phase and Round Resolution
   synchronously in a single deterministic call, then hands control straight back to `HeroTeam` for
   the next round with actions reset — `"EnemyPhase"` stays in the `EncounterPhase` union for
   forward compatibility but is never actually the resting state between commands in Milestone 1.
   `StartExpeditionCommand` gained `enemies: {id, archetypeId}[]` (same pattern as heroes: no
   persistent roster/encounter-template system exists yet, so the command carries enough to
   instantiate enemies from `content.archetypes`); enemies spawn from the *tail* of the passable-
   tile scan order (heroes from the front), guaranteeing non-overlapping spawns. `combatDefaults`
   gained `baseEnemyHp`. `resolveEnemyPhase` is a pure, deterministic, data-driven function (no rng
   consumed — targeting/movement are fully tie-broken by distance then coordinate): each living
   enemy, processed in sorted-id order, attacks the nearest Active hero if in melee range+LOS
   (`AttackResolved`, `HeroDowned` on hp reaching 0), otherwise moves toward the nearest Active hero
   via the same BFS reachability used for hero movement. Downed heroes are excluded from enemy
   targeting. `propagateFire` is now wired into every round's resolution automatically. `HeroAttack`
   is implemented (melee/ranged, archetype-grant + range + LOS validated, flat
   `combatDefaults.basicAttackDamage`, `EnemyDefeated` emitted on kill) — the enemy target type it
   needed now exists. Added a defensive `hero.status !== "Active"` guard to `HeroMove`/
   `HeroUseAbility`/`HeroInteract`/`HeroAttack` so a Downed hero can't act even after its
   `actionsRemaining` resets next round (full death-save resolution is still Slice 5's job).
   Tests landed: enemy spawn/positioning, `HeroAttack` damage/kill/range/grant coverage,
   `resolveEnemyPhase` attack-vs-move-vs-downed-vs-multi-enemy-determinism coverage, and an
   end-to-end `EndHeroTeamPhase` round-transition test. 77/77 tests passing repo-wide.
5. **Downed state + hybrid death saves** — DONE. `HeroStatus` gains `"Stabilized"`; `Hero` gains
   `deathSaveSuccesses`/`deathSaveFailures`. The locked modifier table (age, injuries, bleeding/
   poisoned, medical trait) references data the Hero model doesn't have yet (age/injuries/traits/
   status-effects are later slices) — rather than fabricate those, only `protectedByAlly` is
   computed (live adjacency to an Active ally); the rest stay as reserved `combatDefaults.deathSave`
   values for later slices to wire up. `resolveDeathSaveForHero` (`packages/simulation/src/
   deathSave/`) rolls a d20 via a forked `"death-saves:round-N"` stream, applies the threshold
   (10+), and tracks successes/failures to `Stabilized`/`Dead`. `applyDamageWhileDowned` implements
   "additional damage while Downed → +1 automatic failure" as an immediate failure (no roll) rather
   than a modifier on a future roll — wired into `HeroUseAbility`'s `Damage` effect so friendly-fire
   (or, later, environmental hazards) on a Downed hero triggers it; enemy AI deliberately does not
   target Downed heroes this slice, per the core invariant against silently erasing a player's
   progress via one background roll. Death-save resolution runs inside `EndHeroTeamPhase`'s Round
   Resolution step (after Enemy Phase, before fire propagation), for every Downed hero each round,
   sorted by id. `DeathSaveRolledEvent` gained an `automatic` field to distinguish real d20 rolls
   from auto-failures.
   Tests landed: `downed_hero_stabilizes_after_three_successes`, `downed_hero_dies_after_three_failures`
   (both via deterministic fixed-seed search over terminal outcomes), `downed_damage_adds_failure`,
   `property_death_save_modifiers_never_produce_nan_or_infinity` (fast-check, 200 runs), plus
   protectedByAlly and end-to-end `EndHeroTeamPhase` round-resolution coverage. 87/87 tests passing.
6. **Injury application** — DONE, on stabilization (not death — per the MVP flow "Downed → Death
   Saves → Apply Permanent Injury → Complete Battle", injuries are the cost of surviving, matching
   the core invariant "injuries should create history and alternate build opportunities, not only
   permanent degradation"). `Hero` gains `stats: Record<string, number>` (seeded from the
   archetype's `baseStats` at spawn — previously unused content data, now real) and
   `injuryIds: string[]`. `applyInjuryToHero` applies `statModifiers` onto the stat bag;
   `isActionDisabledByInjury` is wired into `HeroAttack`/`HeroUseAbility`'s existing archetype-grant
   check so `disabledActions` has real mechanical teeth, not just inert data. `pickInjuryForHero` is
   a deterministic uniform pick over injuries (no weighting scheme is locked for injuries, unlike
   traits in Slice 7), preferring a body slot the hero doesn't already carry an injury on, falling
   back to the full pool once every slot is taken. Wired into `EndHeroTeamPhase`'s Round Resolution
   immediately after a hero's death save stabilizes them, emitting `InjuryApplied`.
   Tests landed: `injury_definition_applies_expected_body_state` (stat deltas + injuryIds), the
   disabled-action wiring, deterministic/slot-avoidance/fallback coverage for the picker, and an
   end-to-end `EndHeroTeamPhase` stabilize→injury integration test. 98/98 tests passing.
7. **Weighted trait draw on an XP/leveling system** — DONE, revised per direction mid-slice: the
   trait draw is no longer tied to stabilizing from Downed (that stays purely an injury trigger);
   it now fires from leveling up. `combatDefaults.leveling` gains `xpPerEnemyDefeated` (25) and a
   flat `xpPerLevel` threshold (100) — a real per-monster XP table or curved leveling formula is
   more than Milestone 1 needs. `Hero` gains `xp`, `level`, `traitIds`, `pendingTraitOfferIds`.
   `HeroAttack` awards xp to the killer on a kill; `awardXpToHero` loops (handling multiple level-ups
   from one large award), and each level-up calls `drawTraitChoices` and stores the offer on the
   hero. `drawTraitChoices` implements the locked degenerate-pool rule exactly (>=3 eligible → draw
   3 weighted without replacement; 1-2 → return all; 0 → `NoEligibleTraits`, non-crashing).
   Eligibility checks `maxStacks`, `exclusions`, and `requirements` against `computeHeroTags` (the
   hero's archetype tag plus any `grantedTraitPoolTags` from carried injuries — the concrete
   mechanism behind "injuries create alternate build opportunities"). Weight = `baseWeight` +
   matching `weightInfluences`, clamped to 0, with uniform fallback if all weights are 0.
   `ChooseTrait` validates the traitId was actually offered, applies `combatModifiers` onto the
   hero's stat bag (same mechanism as injury `statModifiers`), and emits `TraitChosen` with the
   full offer list. `isActionGrantedToHero` replaces the old archetype-only grant check in
   `HeroAttack`/`HeroUseAbility` so trait-`grantedActions` (e.g. Precise Strike) actually work. Adds
   `XpAwarded`/`HeroLeveledUp` to the domain event catalog.
   Tests landed: `trait_draw_returns_three_distinct_eligible_traits`,
   `trait_draw_returns_all_when_pool_has_fewer_than_three`,
   `trait_draw_returns_no_eligible_traits_when_pool_is_empty`, eligibility/weighting/determinism
   coverage, `ChooseTrait` end-to-end, and an XP/level-up/trait-offer integration test through
   `HeroAttack`. 118/118 tests passing.
8. **Story outcome** (Advance/Stall/Regress) — DONE. Same gap as Slice 4: no `CompleteExpedition`
   command exists in the locked catalog, so the outcome is computed automatically, once, the
   moment combat becomes decisive — checked after `HeroAttack` (a kill might be the last enemy) and
   after `EndHeroTeamPhase`'s round resolution (a death save might complete a wipe). Rule: Advance
   when every enemy is Dead; Regress when every hero is Dead; Stall when no hero remains Active
   (Downed/Stabilized but not all dead) — the fight grinds to a halt without a clean win or loss.
   `EncounterState` gains `siteId` (M1 has no persistent story-arc system yet, so the targeted site
   stands in as the `storyId` on `StoryOutcomeSet` — consistent with the hero/enemy archetype-reuse
   precedent from Slice 4). `SimulationState.expeditionOutcome` is set exactly once and never
   re-evaluated (`applyExpeditionOutcome` is idempotent). Once an expedition's outcome resolves,
   further commands are still technically legal (no "expedition over" lockout) — a known, explicitly
   deferred gap; the Chronicle-level "return to map, start a new expedition" loop is Milestone 3
   territory anyway.
   Tests landed: all three outcome conditions (including the priority/no-enemies-ever edge cases),
   idempotency, and end-to-end integration tests through both `HeroAttack` (Advance) and
   `EndHeroTeamPhase` (Regress, via deterministic seed search over a death-save failure). 129/129
   tests passing.
9. **Save/load** — DONE, wired end-to-end through `packages/persistence` against real (non-empty)
   canonical gameplay state. `takeSnapshot`/`restoreSnapshot` already existed from the scaffold PR
   wrapping `@tdc/simulation`'s `serializeState`/`deserializeState`, but were only exercised against
   the empty placeholder state. New coverage plays a real sequence (`StartExpedition` → `HeroMove` →
   `EndHeroTeamPhase`, so the map, hero/enemy state, and rng lineage are all non-trivial) and
   round-trips it. Also verifies play continues identically whether resumed from a restored snapshot
   or the original in-memory state — the actual point of save/load, not just structural equality.
   Tests landed: `save_load_round_trip_preserves_canonical_state`, map/hero/enemy field-level
   round-trip coverage, continue-after-restore determinism, and chronicle-time/schema-version
   handling. 133/133 tests passing.
10. `content_bundle_is_validated_before_simulation` and `content_linker_rejects_unknown_references`
    were already covered from the scaffold PR (`packages/content/src/loadContentBundle.test.ts` and
    `linker.test.ts`) and still pass. No GitHub Actions CI pipeline exists in this repo yet, and
    none of the design docs mandate one for Milestone 1 — the "CI-enforced gate" framing in the
    original required-tests list is about ordering within a CI job that doesn't exist yet, so it's
    out of scope here; the tests themselves are the actual deliverable and are green.

Each slice stayed inside `packages/simulation` + `packages/content`; no dynasty/story-engine/
multiplayer systems were touched, per Milestone 1's explicit out-of-scope list. **All 10 items are
now complete — Milestone 1 is done.** 133/133 tests passing, clean lint, clean typecheck.

## 7. Explicitly not in this PR or the next one

Online multiplayer, dynasty marriage/children, complex AI schemes, server-wide persistence,
guild economy, production art pipeline, and any `apps/client` rendering code — all per
`docs/MVP.md` §"MVP Explicitly Does Not Need" and `docs/MILESTONE-01.md` §"Out of Scope".

## 8. Invariants checklist (docs/INVARIANTS.md)

- [x] `packages/simulation` remains framework-free.
- [x] No `Math.random()` in canonical simulation.
- [x] No wall-clock time determines canonical outcomes.
- [x] No browser, rendering, filesystem, network, or database API used by canonical code.
- [x] RNG state is explicit, deterministic, and serializable.
- [x] External content is validated and referentially linked before simulation use.
- [x] Reducers/handlers are pure and exhaustive (stub, but exhaustive).
- [x] Persisted snapshots/events include schema versions.
- [x] Canonical serialization uses recursively sorted keys.
- [x] New behavior has deterministic tests (23 passing).
- [x] Milestone scope has not expanded — no gameplay implemented.
- [ ] N/A this PR: "Cross-system consequences expressed as domain events" — no cross-system
      consequences exist yet since there's no gameplay reducer.
