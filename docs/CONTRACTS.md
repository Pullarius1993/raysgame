# Simulation Public Contracts

This document defines the public surface of `packages/simulation`. Server code, tests, tools, and optional client prediction may import these contracts. They must not reach into simulation internals.

## Public Surface

```ts
export type SimulationState = {
  readonly schemaVersion: 1;
  // Internal canonical state is exposed through versioned domain types,
  // but callers should treat the aggregate as authoritative and immutable.
};

export type RngState = {
  readonly algorithm: "xoshiro128**";
  readonly s0: number;
  readonly s1: number;
  readonly s2: number;
  readonly s3: number;
};

export type ContentBundle = {
  readonly traits: readonly TraitDef[];
  readonly injuries: readonly InjuryDef[];
  readonly archetypes: readonly ArchetypeDef[];
  readonly actions: readonly ActionDef[];
  readonly resources: readonly ResourceDef[];
  readonly stats: readonly StatDef[];
  readonly bodySlots: readonly BodySlotDef[];
  readonly combatDefaults: CombatDefaults;
};

export type Command =
  | StartExpeditionCommand
  | HeroMoveCommand
  | HeroAttackCommand
  | HeroUseAbilityCommand
  | HeroInteractCommand
  | EndHeroTeamPhaseCommand
  | ChooseTraitCommand;

export type DomainEvent =
  | MapGeneratedEvent
  | HeroMovedEvent
  | AttackResolvedEvent
  | HeroDownedEvent
  | DeathSaveRolledEvent
  | HeroStabilizedEvent
  | HeroDiedEvent
  | InjuryAppliedEvent
  | TraitChosenEvent
  | StoryOutcomeSetEvent;

export function createInitialState(
  seed: string,
  content: ContentBundle,
): { state: SimulationState; rng: RngState };

export function applyCommand(
  state: SimulationState,
  rng: RngState,
  command: Command,
  content: ContentBundle,
): {
  state: SimulationState;
  events: readonly DomainEvent[];
  rng: RngState;
};

export function serializeState(
  state: SimulationState,
  rng: RngState,
): string;

export function deserializeState(
  payload: string,
): { state: SimulationState; rng: RngState };
```

## Contract Rules

- Reducers and command handlers are pure and exhaustive.
- Variant-heavy types use discriminated unions.
- Exhaustive `switch` statements end in a `never` assertion.
- `packages/simulation` may not call `Date.now()`, `new Date()` for outcomes, `Math.random()`, browser APIs, filesystem APIs, network APIs, databases, or rendering APIs.
- Never depend on unsorted object/dictionary iteration when order can affect outcomes.
- Content is injected through `ContentBundle`. `packages/simulation` never imports content JSON or content TS modules directly.
- Runtime boundary validation occurs before commands, content, network payloads, or save payloads enter trusted simulation logic.
- Canonical serialization recursively sorts keys and preserves RNG state exactly.
- Server authority remains canonical. Client prediction, if later implemented, must reconcile to authoritative events.

## Command Rejection

Invalid commands return or emit a deterministic typed rejection result. They must not partially mutate state.

Examples:
- hero has no actions remaining,
- target tile is unreachable,
- target is outside legal range,
- wrong combat phase,
- referenced entity does not exist.

The exact rejection representation should be finalized in the Milestone 1 planning PR.
