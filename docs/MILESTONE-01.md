# Milestone 1 — Tactical Prototype

## Goal

Prove the deterministic tactical combat foundation independently of rendering and future multiplayer systems.

## Scope

Implement:
- square-grid tactical board,
- 4 heroes,
- 2 actions per hero per Hero Team Phase,
- interleaved hero activation,
- basic movement and attacks,
- simple enemy AI,
- three deterministic environmental interactions,
- Downed state,
- d20-style hybrid death saves,
- five data-driven permanent injuries,
- weighted deterministic three-choice trait draw,
- Advance / Stall / Regress story outcome,
- save/load round trip,
- headless tests.

## Locked Prototype Numbers

| Rule | Default |
| --- | --- |
| Grid | Square |
| Party size | 4 |
| Actions per hero | 2 |
| Base move | 4 tiles for 1 action |
| Base HP | 10 |
| Basic melee range | 1 orthogonal tile |
| Basic ranged range | 6 tiles |
| Basic attack damage | 3 |
| Hit model | Guaranteed unless blocked by LOS or explicit status |
| Cover | Blocks LOS completely in MVP |

## Death Save Rule

```text
roll = d20 + modifiers
success if roll >= 10

3 successes -> Stabilized
3 failures  -> Permanent Death

Modifiers:
  age 50-64           -1
  age 65+             -2
  each major injury   -1
  bleeding            -2
  poisoned            -1
  protected by ally   +1
  medical trait       +2
  high-quality aid    +2

additional damage while Downed -> +1 automatic failure
```

All values are data/config driven.

## Trait Schema

```ts
export const TraitSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  sourceTags: z.array(z.string()).default([]),
  baseWeight: z.number().int().nonnegative(),
  maxStacks: z.number().int().positive().default(1),
  requirements: z.array(z.string()).default([]),
  exclusions: z.array(z.string()).default([]),

  combatModifiers: z.array(z.object({
    type: z.string().min(1),
    value: z.number().int(),
  })).default([]),

  grantedActions: z.array(z.string()).default([]),

  resourceRules: z.array(z.object({
    resourceId: z.string().min(1),
    trigger: z.string().min(1),
    delta: z.number().int(),
  })).default([]),

  weightInfluences: z.array(z.object({
    conditionTag: z.string().min(1),
    weightDelta: z.number().int(),
  })).default([]),

  presentation: z.object({
    description: z.string(),
  }),
});
```

## Injury Schema

```ts
export const InjurySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  severity: z.enum(["Minor", "Major", "Critical"]),
  bodySlot: z.string().min(1),
  permanent: z.boolean(),

  deathSaveModifier: z.number().int().default(0),

  statModifiers: z.array(z.object({
    stat: z.string().min(1),
    delta: z.number().int(),
  })).default([]),

  disabledEquipmentSlots: z.array(z.string()).default([]),
  disabledActions: z.array(z.string()).default([]),
  grantedTraitPoolTags: z.array(z.string()).default([]),

  visualOverrides: z.array(z.object({
    slot: z.string().min(1),
    replacementLayer: z.string().min(1),
  })).default([]),

  recoveryOptions: z.array(z.string()).default([]),
  storyTags: z.array(z.string()).default([]),
});
```

## Trait Queue Entry

```ts
export const TraitQueueEntrySchema = z.object({
  traitId: z.string().min(1),
  weight: z.number().int().positive(),
  sources: z.array(z.object({
    type: z.string().min(1),
    value: z.number().int(),
  })),
});
```

Draw up to 3 distinct eligible traits without replacement using the seeded PRNG.

Degenerate pool rule:
- If 3 or more eligible traits exist, draw exactly 3.
- If 1 or 2 eligible traits exist, return all eligible traits; do not duplicate and do not backfill from unrelated pools.
- If 0 eligible traits exist, return an explicit `NoEligibleTraits` result and emit/log a content-progression warning. This is valid runtime behavior and must not crash the simulation.




## Content Authoring Rules

- Traits, injuries, archetypes, story templates, actions, resources, stats, body slots, and combat constants live under `packages/content`.
- Definitions are plain data validated by Zod schemas from `packages/schemas`.
- After shape validation, the mandatory content-linking pass resolves all referenced IDs.
- `packages/simulation` receives a fully validated and linked `ContentBundle`; it never imports content files directly.
- The Trait and Injury examples in this document are the Milestone 1 golden fixtures. Keep them valid as schemas evolve.
- All combat and death-save tuning values come from the injected `combatDefaults` object sourced from `packages/content/src/combatDefaults.ts`.

## Content Linking Pass

After Zod shape validation, load all content into registries and perform a second referential-integrity pass.

The loader must reject content when any referenced identifier is missing. At minimum, validate:

- `bodySlot`
- `category`
- `grantedActions`
- `disabledActions`
- `resourceId`
- `stat`
- trait IDs used by queues
- injury IDs
- archetype IDs
- story/encounter references added during Milestone 1

Errors must include both the source entity ID and the unresolved reference.


## MVP Command Catalog

Canonical gameplay commands for Milestone 1:

- `StartExpedition`
- `HeroMove`
- `HeroAttack`
- `HeroUseAbility`
- `HeroInteract`
- `EndHeroTeamPhase`
- `ChooseTrait`

Application/persistence operations such as save/load are outside the pure gameplay command reducer. `SaveGame` and `LoadGame` may exist at the application layer and must call canonical `serializeState` / `deserializeState`.

Enemy actions are resolved by deterministic simulation logic after `EndHeroTeamPhase`; do not trust a client-supplied `EnemyPhaseComplete` command as authoritative.

## MVP Domain Event Catalog

- `MapGenerated`
- `HeroMoved`
- `AttackResolved`
- `HeroDowned`
- `DeathSaveRolled`
- `HeroStabilized`
- `HeroDied`
- `InjuryApplied`
- `TraitChosen`
- `StoryOutcomeSet`

Persistence/application envelopes may additionally record `SnapshotTaken`.

Combat must never directly mutate dynasty, relationship, organization, or story internals. It emits domain events consumed by the appropriate subsystem.

## Definition of Done

- A fixed seed produces the same tactical map across repeated runs.
- Four heroes can complete a full Hero Team Phase.
- Hero actions may be interleaved.
- No hero can spend more than 2 base actions in a phase.
- Enemy AI completes an Enemy Phase without client/rendering logic.
- At least 3 environmental interactions work deterministically.
- A hero can be Downed, stabilized, or permanently die.
- Every death-save roll is replayable from recorded state and RNG.
- Combat emits domain events rather than mutating unrelated systems directly.
- At least 5 injury definitions load from validated data.
- Trait level-up draws exactly 3 distinct eligible traits when at least 3 are eligible, returns all eligible traits when fewer than 3 exist, and returns an explicit `NoEligibleTraits` result when none exist.
- Story outcome can be Advance, Stall, or Regress.
- Save/load round trip preserves canonical state.
- All Milestone 1 simulation tests pass headlessly in CI with zero browser or rendering dependencies.

## Required Tests

```text
same_seed_generates_same_map
same_commands_and_seed_generate_same_events
hero_cannot_spend_more_than_two_actions
team_phase_allows_interleaved_hero_actions
downed_hero_stabilizes_after_three_successes
downed_hero_dies_after_three_failures
downed_damage_adds_failure
injury_definition_applies_expected_body_state
trait_draw_returns_three_distinct_eligible_traits
trait_draw_returns_all_when_pool_has_fewer_than_three
trait_draw_returns_no_eligible_traits_when_pool_is_empty
content_linker_rejects_unknown_references
canonical_serialization_sorts_keys_recursively
xoshiro_output_uses_unsigned_32_bit_semantics
property_death_save_modifiers_never_produce_nan_or_infinity
property_map_is_always_connected
environmental_fire_spread_is_deterministic
interleaved_actions_from_multiple_heroes_in_one_phase
command_rejected_when_hero_has_no_actions_left
content_bundle_is_validated_before_simulation
rng_state_is_serialized_and_restored
save_load_round_trip_preserves_canonical_state
```

## Out of Scope

- online multiplayer,
- dynasty marriage/children,
- complex schemes,
- long-running server persistence,
- full guild economy,
- production-ready modular art pipeline.
