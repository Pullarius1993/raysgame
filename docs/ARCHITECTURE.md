# 1. Product Vision

The game is a persistent multiplayer tactical role-playing game in which players lead dynastic Houses inside a shared,
    procedurally evolving Chronicle. Players recruit and develop heroes, form parties, travel across a procedural strategic map,
    participate in turn-based tactical battles, build relationships, raise descendants, scheme against rival Houses, uncover secrets,
    and contribute to server-wide stories that can advance, stall, regress, escalate, resolve, or remain dormant across generations.

> Primary fantasy: The world remembers. Heroes have one life. Dynasties rise and fall. Rival players can create
    dangerous problems for one another, but the most important consequences are expressed through playable stories and tactical events.

A Chronicle is intended to last approximately 6–12 months or longer. The server accumulates a unique history made of living Houses,
    extinct bloodlines, feuds, marriages, lost settlements, transformed heroes, legendary battles, secrets, relics, and unresolved stories.

# 2. Core Design Pillars

> Your Heroes Have One Life Heroes age, become injured, transform, retire, have descendants, and may permanently die. The World Remembers Important outcomes persist in the Chronicle and influence future content generation. Adventure Together, Scheme Apart Players cooperate in expeditions while their Houses form rivalries, alliances, feuds, and secret plots. Simulation Creates Adventures Political, social, dynastic, and world simulation should generate expeditions and encounters whenever practical.

## Design Invariants

- Major hostile player actions must create meaningful counterplay.

- No rival player should be able to silently delete another player's long-term progress through a single background dice roll.

- Important characters participate in deeper simulation more frequently; minor characters still participate but at lower frequency.

- Hero progression should be influenced rather than perfectly planned.

- Persistent injuries should create history and alternate builds, not merely degrade characters into uselessness.

- Generic systems should be data-driven so content designers can create many story types without rewriting core logic.

# 3. System Architecture

The game can be understood as seven connected simulation layers:

## 3.1 Required TypeScript-First Architecture

> Hard architectural decision: the simulation is the center of gravity. Canonical game rules live in a pure,
  deterministic TypeScript package that is shared by server-side execution, testing, tooling, and optionally local client prediction.
  The mobile client is a presentation and input layer; it is never the canonical authority for persistent game outcomes.

Recommended monorepo structure:

```text
apps/
  client/             # Mobile-first client UI and rendering
  server/             # Authoritative multiplayer server
  tools/              # Optional content/admin/debug tooling

packages/
  simulation/         # Pure deterministic game rules and state transitions
  content/            # Traits, injuries, archetypes, stories, encounters
  schemas/            # Runtime validation and shared data schemas
  protocol/           # Client/server commands, events, wire contracts
  persistence/        # Snapshot/event serialization helpers
  test-support/       # Seeds, fixtures, generators, simulation harnesses
```

The simulation package must have no dependency on browser APIs, rendering libraries, DOM APIs, mobile APIs, wall-clock time,
  network sockets, databases, or framework lifecycle hooks. It receives explicit state, commands, content, and RNG state, then returns
  new canonical state and emitted domain events.

```text
Client submits Command
  -> Server authenticates and validates
  -> simulation package resolves command
  -> simulation emits Domain Events
  -> server persists events / snapshot
  -> server broadcasts authoritative result
  -> client renders state and events
```

## 3.2 Determinism Rules for TypeScript

> These rules are mandatory for canonical simulation code. The same prior state, ordered commands, content data, and RNG state must always produce the same canonical domain events and resulting state.

- Use integer math for canonical values whenever possible. Health, damage, actions, movement cost, relationship values,
  story progress, trait weights, resource counts, and death-save rolls should be integers.

- Use fixed-point integer representations for fractional values. Example: represent 12.5% as 1250 basis points.

- Do not rely on floating-point equality for canonical outcomes. JavaScript numbers are IEEE-754 doubles; keep authoritative
  calculations within safe integer ranges or use explicit fixed-point/BigInt where required.

- All randomness comes from an explicit seeded PRNG object. Do not use Math.random() inside canonical simulation.

- Record enough RNG state for replay. Persist the root seed plus deterministic stream/counter state or equivalent.

- Use stable ordering. Sort entity IDs/keys before iteration whenever order could affect results.

- No wall-clock reads in canonical simulation. Real timestamps are metadata only.

- No frame-delta or animation dependency. Turn-based outcomes must be independent of rendering FPS and client timing.

- Every command must be pure from the simulation's perspective. Same input state + command + RNG state => same events and state.

- Serialization must round-trip exactly. Save/load must preserve canonical integers, IDs, RNG state, and story variables.

## 3.3 Type Modeling Requirements

Use discriminated unions for commands, domain events, story states, and other variant-heavy models. Every reducer/handler should use exhaustive
  switching so adding a new variant creates a compile-time error until all required consumers are updated.

```text
type StoryState =
  | { kind: "TRIGGERED" }
  | { kind: "INTRODUCED" }
  | { kind: "ACTIVE" }
  | { kind: "STALLED" }
  | { kind: "REGRESSED" }
  | { kind: "ESCALATED"; level: number }
  | { kind: "DORMANT" }
  | { kind: "CRISIS" }
  | { kind: "RESOLVED"; resolution: ResolutionType };
```

## 3.4 Runtime Validation

Static TypeScript types are not sufficient at TypeScript boundaries. Content files, save files, network messages, and admin/tooling inputs must be
  validated at runtime with a schema library such as Zod, Valibot, or an equivalent solution chosen by the implementation team.

# 4. Core Data Model

## 4.1 Entity

All persistent simulation objects should have a stable unique identifier and common metadata.
    Prefer composition over a deep inheritance hierarchy.

```text
{
  "id": "uuid",
  "entityType": "Character | Organization | Location | Item | Creature | StoryArc | Expedition",
  "createdAtChronicleTime": 1234,
  "tags": ["hero", "player_house_member"],
  "historyEventIds": []
}
```

## 4.2 Character

| Field | Purpose |

| --- | --- |

| identity | Name, age, pronouns, portrait/body parts, presentation metadata. |

| family | Parents, children, siblings, spouse/partners, dynasty membership. |

| personalityTraits | Behavioral tendencies that influence AI goals and scheme preferences. |

| relationships | Directional relationship references to other characters. |

| secrets | Secrets known, owned, or attached to the character. |

| narrativeWeight | Controls simulation frequency and story-selection priority. |

| combatProfile | Archetype, stats, actions, resources, equipment, trait queue. |

| bodyState | Modular body slots and persistent mechanical injury/transformation states. |

| healthState | Current HP, wounds, downed state, death-save state, chronic injuries. |

| goals | Current AI goals or player-directed priorities. |

| organizationMemberships | House, guild, faction, employer, cult, etc. |

## 4.3 Organization

```text
{
  "id": "uuid",
  "type": "House | Guild | Faction | SettlementGovernment | Cult | MonsterFaction",
  "members": [],
  "resources": {},
  "relationships": {},
  "influenceByTarget": {},
  "reputationByAudience": {},
  "knowledge": [],
  "capabilities": [],
  "goals": [],
  "activeSchemes": [],
  "historyEventIds": []
}
```

## 4.4 Location

```text
{
  "id": "uuid",
  "regionId": "uuid",
  "locationType": "Settlement | Ruin | Wilderness | Lair | Stronghold | HiddenSite",
  "state": "Healthy | Threatened | Occupied | Ruined | Corrupted | Dormant",
  "neighbors": [],
  "ownerOrControllerId": null,
  "organizationInfluence": {},
  "threat": 0,
  "hope": 0,
  "discovery": 0,
  "tags": [],
  "activeStoryIds": []
}
```

## 4.5 Persistent Item / Relic / Creature

Unique objects should be entities, not only counters. A relic, captured monster, cursed book, or legendary weapon may have ownership,
    history, secrets, and story hooks.

# 5. Generic Chronicle & Story Engine

## 5.1 Story Arc State Machine

All long-running narratives should use a generic state model.

```text
TRIGGERED
  -> INTRODUCED
  -> ACTIVE

ACTIVE
  -> ADVANCED
  -> STALLED
  -> REGRESSED
  -> ESCALATED
  -> DORMANT

ADVANCED / REGRESSED / ESCALATED
  -> ACTIVE
  -> CRISIS

DORMANT
  -> REACTIVATED
  -> ACTIVE

CRISIS
  -> RESOLVED

RESOLVED
  -> CONSEQUENCES_APPLIED
  -> FOLLOW_UP_HOOKS_GENERATED
```

## 5.2 Story Evaluation Outcomes

| Outcome | Meaning |

| --- | --- |

| Advance | Players or simulation actors move the story toward discovery, confrontation, or resolution. |

| Stall | No decisive progress occurs. The story remains active and may generate alternate opportunities. |

| Regress | Opposing forces gain ground, players fail, or a negative condition worsens. |

| Escalate | New stakes, enemies, locations, or mechanics become active. |

| Dormant | The story stops producing frequent content but remains in world history and can reactivate. |

| Crisis | The story enters a decisive high-stakes phase. |

| Resolve | The story receives a canonical outcome. |

## 5.3 Resolution Types

Success Partial Success Failure Compromise Transformation Unresolved

## 5.4 Story Sources

- World Stories: invasions, monster growth, disasters, discoveries.

- Character Stories: rivalries, romance, trauma, ambition, corruption.

- Dynasty Stories: succession, disputed heirs, marriage politics, extinction risk.

- Scheme Stories: assassination plots, kidnapping, theft, sabotage, summoning.

- Faction Stories: alliances, wars, rebellions, political shifts.

- Chronicle Stories: server-wide long-horizon threats.

## 5.5 Generic Story Data

```text
{
  "id": "uuid",
  "storyType": "data_defined_type",
  "scope": "Character | House | Region | World",
  "state": "ACTIVE",
  "participants": [],
  "targets": [],
  "variables": {},
  "progress": 0,
  "regression": 0,
  "escalationLevel": 1,
  "conditions": {
    "advance": [],
    "stall": [],
    "regress": [],
    "crisis": [],
    "resolve": []
  },
  "availableOpportunities": [],
  "historyEventIds": []
}
```

## 5.6 Key Rule

> Story systems should produce actionable content. Whenever reasonable, the engine should turn important political or social outcomes into
    expeditions, encounters, decisions, or visible world-state changes rather than resolving everything as invisible numerical modifiers.

# 16. Server Authority & Persistence

## 16.0 Shared Simulation on the Authoritative Server

The authoritative server must import and execute the same packages/simulation rules package used by tests and development tools.
  The client may mirror selected logic for responsiveness, but server output is canonical for multiplayer and persistent Chronicle state.

## 16.1 Authoritative Server

The server is authoritative for Chronicle state, combat results, random seeds, inventory, injuries, deaths, relationships,
    schemes, story progress, and organization state.

## 16.2 Event-Sourced Persistence

Recommended architecture: maintain current snapshots plus an append-only domain event log for important persistent outcomes.

```text
Chronicle Snapshot
  + Event Log
  = Recoverable Persistent State
```

Example events:

- CharacterCreated

- RelationshipChanged

- HeroDowned

- PermanentInjuryApplied

- CharacterDied

- DynastyExtinct

- HouseFounded

- StoryAdvanced

- StoryStalled

- StoryRegressed

- LocationStateChanged

- SchemeDiscovered

- RelicOwnershipChanged

## 16.3 Deterministic Randomness

Determinism is a hard requirement from the first line of simulation code. Every canonical random result must come from an explicitly passed seeded PRNG owned by simulation state or command context. Simulation code must not read wall-clock time, platform randomness, unordered hash-map iteration, frame timing, or rendering state when deciding outcomes.

- All random-number generation is explicit and seeded.

- Store Chronicle seed and any substream/counter information required for replay.

- Use stable ordering before iterating collections whose order can affect outcomes.

- No wall-clock access inside canonical simulation logic.

- No frame-delta dependency for turn-based rules.

- Every command should produce the same domain events from the same prior state and RNG state.

# 17. AI Simulation Model

## 17.1 Goal-Driven Characters

AI-controlled characters should operate from weighted goals influenced by personality, relationships, secrets, organization membership,
    current stories, and Narrative Weight.

```text
Character Context
  -> Generate Candidate Goals
  -> Weight Goals
  -> Select Goal
  -> Generate Valid Actions / Schemes
  -> Evaluate Cost and Risk
  -> Execute or Defer
```

## 17.2 Simulation Frequency

```text
Major characters:
  frequent evaluation

Supporting characters:
  periodic evaluation

Minor characters:
  event-driven or low-frequency evaluation
```

Minor characters should still be eligible as agents, witnesses, lovers, victims, heirs, accomplices, or unexpected protagonists.

## 17.3 AI Safety Against Simulation Explosion

- Cap concurrent active goals per character.

- Cap concurrent schemes per character based on Narrative Weight.

- Use event-driven reevaluation instead of ticking every entity every frame.

- Batch low-priority simulation during chapter transitions.

- Prefer summarized background outcomes for low-importance characters.

# 21. Initial Non-Goals

- Massively real-time open-world movement.

- Real-time tactical combat.

- Direct unrestricted PvP permadeath.

- Perfect deterministic character builds.

- Every NPC running full AI simulation every server tick.

- Hard-coded campaign stories that require identical outcomes on every server.

- Pure spreadsheet schemes with no player-facing consequences for major events.


## Public Simulation Contract

The only supported integration surface for server/tests/tools is documented in `docs/CONTRACTS.md`.

Core flow:

```text
validated ContentBundle + SimulationState + RngState + Command
  -> packages/simulation
  -> new SimulationState + new RngState + DomainEvent[]
```

Content is injected. The simulation package never loads its own JSON/content modules.

Reducers and handlers are pure, deterministic, and exhaustive.

## Client Constraints

The client is presentation and input only. It may later execute a local prediction copy of the simulation for responsiveness, but it must reconcile to authoritative server events.

Touch-first tactical interaction must remain independent of the simulation package.

Client candidates may be evaluated separately. Possible directions include React Native with a 2D rendering layer, a web-based TypeScript client packaged for mobile, or another client technology capable of consuming the protocol. Choosing a client must not force framework dependencies into `packages/simulation`.

## Persistence Contract

See `docs/PERSISTENCE.md`. Snapshots and persisted events are versioned. History is append-only; corrections use compensating events or new snapshots.
