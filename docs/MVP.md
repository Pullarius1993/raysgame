# MVP

# 18. Minimum Playable Prototype

The full game is too large to implement safely as one pass. The first prototype should validate the core tactical-persistence loop
    before dynastic politics and multiplayer simulation are added.

## 18.1 Milestone 1 Definition of Done

Milestone 1 is complete only when all of the following are demonstrably true:

- A fixed seed produces the same tactical map layout across repeated runs.

- Four heroes can complete a full Hero Team Phase using the 2-action economy.

- Players can interleave hero actions within the same team phase.

- Enemy AI completes an Enemy Phase without requiring rendering-layer logic.

- At least three environmental interactions work deterministically.

- A hero can be Downed, make death saves, be stabilized, or permanently die.

- Every death-save roll is reproducible from recorded simulation state and seed.

- Combat emits domain events rather than directly mutating unrelated Chronicle systems.

- At least five injury definitions load from data and apply mechanical/body-state consequences.

- Level-up draws exactly three distinct eligible traits using weighted deterministic selection.

- Story outcome can be set to Advance, Stall, or Regress after an expedition.

- Saving, quitting, loading, and resuming produces the same canonical state.

- All simulation unit tests pass headlessly without requiring active gameplay scenes or rendering.

## 18.2 Required Automated Tests for Milestone 1

- same_seed_generates_same_map

- same_commands_and_seed_generate_same_events

- hero_cannot_spend_more_than_two_actions

- team_phase_allows_interleaved_hero_actions

- downed_hero_stabilizes_after_three_successes

- downed_hero_dies_after_three_failures

- downed_damage_adds_failure

- injury_definition_applies_expected_body_state

- trait_draw_returns_three_distinct_eligible_traits

- save_load_round_trip_preserves_canonical_state

## MVP Vertical Slice

```text
Generate Small Procedural Map
  -> Select 4–6 Persistent Heroes
  -> Choose Map Site
  -> Launch Expedition
  -> Generate Tactical Battle
  -> Play 2-Action Team Turns
  -> Trigger Downed State
  -> Resolve Hybrid Death Saves
  -> Apply Permanent Injury
  -> Complete Battle
  -> Draw 3 Weighted Trait Choices
  -> Choose 1 Trait
  -> Return to Map
  -> Apply Story Outcome:
       Advance / Stall / Regress
  -> Save Persistent State
```

## MVP Must Include

- Deterministic procedural map generation.

- Persistent heroes.

- Basic broad archetypes.

- 2-action turn-based tactical combat.

- Shared team phase for locally controlled heroes.

- At least three environmental interactions.

- Downed state and death saves.

- At least five permanent injury types.

- Weighted trait queue with three choices on level-up.

- Generic story state: Advance, Stall, Regress.

- Save/load of the full prototype state.

## MVP Explicitly Does Not Need

- Full online multiplayer.

- Dynastic marriage and children.

- Complex AI schemes.

- Server-wide 12-month persistence.

- Advanced guild economy.

- Production-ready modular art pipeline.

# 20. Testing Strategy

## 20.0 Recommended TypeScript Test Stack

- Unit/integration runner: Vitest or equivalent.

- Property-based testing: fast-check or equivalent.

- Runtime schema tests: validate all content fixtures and save/network payload examples.

- Replay tests: fixed command sequences + fixed seed must reproduce identical domain events.

## 20.1 Unit Tests

- Story state transitions.

- Trait draw weighting.

- Death-save probability modifiers.

- Injury application.

- Succession resolution.

- Relationship updates.

- Scheme detection logic.

## 20.2 Property-Based Tests

- Procedural world maps are connected.

- No generated site has impossible adjacency.

- Family graphs contain no invalid parent cycles.

- Extinction cannot occur while a valid heir exists.

- Story arcs never enter illegal state transitions.

## 20.3 Deterministic Simulation Tests

Given the same Chronicle seed and ordered event inputs, the simulation should produce the same important outcomes.

## 20.4 Multiplayer Tests

- Action ordering during shared team phase.

- Duplicate action rejection.

- Disconnect/reconnect recovery.

- Server-authoritative anti-cheat validation.

- Rollback/replay from event log.

## 20.5 Long-Horizon Simulation Tests

Automated bots should simulate hundreds of chapter transitions to detect runaway population growth, impossible succession chains,
    narrative spam, permanent story deadlocks, overpowered House snowballing, and excessive database growth.
