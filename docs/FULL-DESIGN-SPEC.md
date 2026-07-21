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
  validated at runtime with Zod. Zod is the locked runtime schema library for the initial implementation.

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

# 6. Procedural World Map

## 6.1 World Structure

The Chronicle map is generated as a graph of regions and sites. It should feel like a strategic board rather than a continuous open world.

```text
World
  -> Regions
      -> Sites
          -> Connections / Roads
          -> State
          -> Threat
          -> Influence
          -> Story Hooks
```

## 6.2 Generation Requirements

- Every region must have multiple traversal paths.

- Important sites should not be isolated unless intentionally gated.

- World generation should seed hidden content, factions, and dormant stories.

- Generated maps must support later state changes: settlement growth, destruction, corruption, occupation, rebuilding.

- Map generation must be deterministic from a Chronicle seed when possible.

## 6.3 Persistent Site Evolution

```text
Village
  -> Prosperous Settlement
  -> Threatened
  -> Besieged
  -> Ruined
  -> Haunted Ruins
  -> Reclaimed
```

State transitions are data-driven. A site can accumulate tags and history so later procedural content references what happened there.

## 6.4 Regional Metrics

- Threat: hostile activity and instability.

- Hope: local resilience and morale.

- Discovery: revealed knowledge and uncovered opportunities.

- Influence: stored per organization and target, not as one global stat.

# 7. Expeditions

## 7.1 Expedition Structure

```text
Select Objective
  -> Assemble 4–6 Hero Party
  -> Travel
  -> Story Event
  -> Optional Branch
  -> Tactical Encounter
  -> Decision / Discovery
  -> Additional Risk
  -> Return
  -> Apply Consequences
```

## 7.2 Expedition Types

Expeditions are not always combat missions. Data-defined types may include investigation, diplomacy, rescue, escort, hunting,
    exploration, sabotage, defense, ritual, capture, recovery, or assassination prevention.

## 7.3 Expedition State

```text
{
  "id": "uuid",
  "objective": {},
  "originLocationId": "uuid",
  "destinationLocationId": "uuid",
  "party": [],
  "participantsByPlayer": {},
  "storyArcIds": [],
  "encounters": [],
  "status": "Preparing | Active | Suspended | Completed | Failed | Abandoned",
  "consequencesPending": []
}
```

## 7.4 Mobile Session Target

Standard expeditions should generally support 10–30 minute sessions and must be suspendable. Tactical battles should also persist
    safely if a player temporarily disconnects.

# 8. Turn-Based Tactical Combat

## 8.1 Combat Structure

```text
Hero Team Phase
  -> heroes act in any order
  -> each hero normally has 2 actions
  -> player may switch between controlled heroes
  -> team ends phase

Enemy Phase
  -> enemy AI acts

Round Resolution
  -> hazards
  -> death saves
  -> statuses
  -> environmental propagation

Repeat
```

## 8.2 Universal Action Economy

Every hero begins from a simple 2-action baseline.

- Move

- Attack

- Use ability

- Interact with environment

- Stabilize ally

- Drag or carry downed ally

- Use item

## 8.3 Environmental Interaction

- Fire can spread through flammable terrain.

- Water can conduct electrical effects.

- Smoke can obstruct vision.

- Darkness can modify selected creatures and abilities.

- Objects can provide cover, break, move, or become hazards.

- Abilities may transform battlefield objects into tactical resources.

## 8.4 Multiplayer Team Turn

All players share the Hero Team Phase. A player can use one action on a hero, pause, allow another player to act, then return to the first hero.
    The authoritative server validates all actions.

## 8.5 Disconnect Rules

- Disconnected heroes remain in combat.

- After a timeout, control may be delegated to party leader, another player, or fallback AI depending on party settings.

- All decisions must be server-authoritative and replayable from event logs.

## 8.6 Milestone 1 Combat Defaults

These values are deliberately simple placeholders for the first playable prototype. They must be data-driven constants,
  not hard-coded throughout gameplay code.

| Rule | Prototype Default |

| --- | --- |

| Grid | Square grid, 4-direction movement for path cost; diagonal targeting allowed only where an ability explicitly permits it. |

| Party size | 4 heroes for the first prototype; architecture must support 4–6 later. |

| Actions per hero | 2 per Hero Team Phase. |

| Base movement | 4 tiles for 1 action. |

| Basic melee range | 1 tile orthogonally adjacent. |

| Basic ranged range | 6 tiles. |

| Base hero HP | 10. |

| Basic attack damage | 3 damage before modifiers. |

| Hit model | Prototype uses guaranteed hit unless blocked by line of sight or an explicit status; accuracy/evasion can be added later. |

| Cover | Prototype cover blocks line of sight completely; partial cover bonuses are postponed. |

## 8.7 Prototype Death-Save Formula

The first prototype uses a tunable d20-style survival roll so the rule is easy to test and later rebalance.

```text
death_save_roll = d20 + modifiers

success if death_save_roll >= 10

base process:
  3 successes -> Stabilized
  3 failures  -> Permanent Death

example modifiers:
  age 50-64           -1
  age 65+             -2
  each major injury   -1
  bleeding            -2
  poisoned            -1
  protected by ally   +1
  medical trait       +2
  high-quality aid    +2

additional damage while Downed:
  immediately adds 1 failure
```

All numbers above are prototype defaults and must live in a configuration/data file. The simulation core must expose the complete
  roll inputs and result in the event log for replay and debugging.

# 9. Heroes, Bodies, Injuries & Progression

## 9.1 Broad Archetypes

Example initial archetypes:

- Vanguard

- Ranger

- Mystic

- Warden

- Scoundrel

Archetypes define starting trait pools and baseline identity, but they are not rigid classes.

## 9.2 Influenced Trait Queue

On level-up, the system draws approximately three choices from the hero's personal weighted trait queue.
    The player selects one. The queue evolves based on experience.

```text
Trait Weight Sources:
  Base Archetype
  + Equipment
  + Mentor
  + Relationships
  + Repeated Combat Behavior
  + Permanent Injuries
  + Transformations
  + Supernatural Exposure
  + Story Outcomes
```

## 9.3 Example

```text
Hero: Vanguard

Base pool:
  Shield Bash
  Hold the Line
  Battle Cry

Behavior:
  repeatedly protects allies

Queue changes:
  + Guardian traits

Injury:
  loses one eye

Queue changes:
  + Scarred / Perception-compensation traits

Corruption event:
  exposed to forbidden entity

Queue changes:
  + Corruption traits
```

## 9.4 Secondary Resources

The 2-action system is universal, while traits may introduce custom resource mechanics such as Resolve, Momentum, Focus, Dread, or others.
    These should emerge from the hero's build rather than being mandatory for every archetype.

## 9.5 Downed State and Hybrid Death Saves

```text
HP reaches 0
  -> Hero becomes Downed
  -> Hero begins Death Save process

Death Save chance affected by:
  Age
  Permanent injuries
  Current wounds
  Bleeding / poison
  Traits
  Equipment
  Environmental conditions

Allies may:
  Stabilize
  Heal
  Protect
  Carry
  Drag

Failure threshold reached
  -> Permanent Death
```

## 9.6 Permanent Injuries

Every downing may create a persistent injury. Injuries should be meaningful and visible.

- Damaged eye

- Lost arm

- Damaged leg

- Burn scarring

- Chronic wound

- Curse

- Magical corruption

- Psychological scar

> Injuries must not be purely negative. Some should unlock alternate progression routes, prosthetics, transformations,
    unusual resources, new traits, or story opportunities.

## 9.7 Modular 2D Character Body

Heroes should use layered interchangeable 2D parts.

```text
Body Layers:
  Head
  Face
  Hair
  Torso
  Left Arm
  Right Arm
  Left Hand
  Right Hand
  Legs
  Feet
  Armor Overlays
  Weapon Layers
  Accessories
  Injury Overlays
  Prosthetic Replacements
  Transformation Layers
```

Cosmetic layers remain presentation-only. Important anatomical slots can also hold mechanical states.

## 9.8 Trait Data Schema

```text
{
  "id": "trait.guardian_hold_the_line",
  "name": "Hold the Line",
  "category": "Guardian",
  "sourceTags": ["Vanguard", "ProtectiveBehavior"],
  "baseWeight": 10,
  "maxStacks": 1,
  "requirements": [],
  "exclusions": [],
  "combatModifiers": [
    {
      "type": "DamageReductionWhileAdjacentToAlly",
      "value": 1
    }
  ],
  "grantedActions": [],
  "resourceRules": [],
  "weightInfluences": [
    {
      "conditionTag": "ProtectedAllyRecently",
      "weightDelta": 5
    }
  ],
  "presentation": {
    "description": "Reduce incoming damage while protecting an adjacent ally."
  }
}
```

## 9.9 Injury Data Schema

```text
{
  "id": "injury.lost_left_arm",
  "name": "Lost Left Arm",
  "severity": "Major",
  "bodySlot": "LeftArm",
  "permanent": true,
  "deathSaveModifier": -1,
  "statModifiers": [],
  "disabledEquipmentSlots": ["LeftHand"],
  "disabledActions": [],
  "grantedTraitPoolTags": ["ProstheticEligible", "Scarred"],
  "visualOverrides": [
    {
      "slot": "LeftArm",
      "replacementLayer": "missing_arm"
    }
  ],
  "recoveryOptions": [
    "prosthetic_mechanical",
    "prosthetic_arcane"
  ],
  "storyTags": ["VisibleInjury", "MajorInjury"]
}
```

## 9.10 Trait Queue Representation

```text
{
  "heroId": "uuid",
  "entries": [
    {
      "traitId": "trait.guardian_hold_the_line",
      "weight": 15,
      "sources": [
        {"type": "Archetype", "value": 10},
        {"type": "BehaviorTag", "value": 5}
      ]
    }
  ]
}
```

Level-up selection must use the simulation core's seeded PRNG. For the prototype, draw three distinct eligible traits
  without replacement using their current weights, then let the player choose one.

# 10. Dynasties & Succession

## 10.1 Player House

Each player begins with a founding House and bloodline. The House persists through descendants while the bloodline remains alive.

## 10.2 Succession

- The House has a current leader.

- Leadership may pass through inheritance, appointment, abdication, or story events.

- Succession rules should be configurable by content or House law systems later.

## 10.3 Extinction

If the bloodline has no eligible living continuation, the dynasty becomes permanently extinct.

The player remains on the same server by selecting an eligible unrelated Chronicle hero to found a new House.
    The extinct House remains in history and may continue affecting the world through relics, estates, debts, secrets, rivals, or dormant stories.

## 10.4 Inheritance

Descendants may inherit visual traits, personality tendencies, and selected rare hereditary traits with randomness.
    The system should discourage deterministic "perfect breeding" optimization.

# 11. Relationships, Personality & Narrative Weight

## 11.1 Relationship Model

Relationships may be directional and multidimensional.

```text
{
  "fromCharacterId": "A",
  "toCharacterId": "B",
  "friendship": 40,
  "romance": 0,
  "TypeScript": 25,
  "fear": 10,
  "rivalry": 15,
  "resentment": 0,
  "loyalty": 30,
  "tags": ["mentor_student"]
}
```

## 11.2 Personality

Personality traits alter AI goal selection and scheme likelihood. They should bias behavior rather than hard-lock it.

## 11.3 Narrative Weight

Every named character participates in the social simulation, but at different frequencies.

| Tier | Examples | Simulation Frequency |

| --- | --- | --- |

| Major | Player heirs, House leaders, legendary heroes, villains | High |

| Supporting | Active heroes, spouses, notable relatives, faction leaders | Medium |

| Minor | Distant relatives, retired minor heroes, ordinary recruits | Low |

Narrative Weight is dynamic. A minor character who becomes central to a major event can rise in importance.
    Characters can later fade back toward background simulation.

# 12. Schemes, Intelligence & Secrets

## 12.1 Hidden by Default

Schemes are not globally visible. Targets discover them through intelligence, clues, witnesses, intercepted communications,
    failed attempts, prisoners, relationships, or counter-schemes.

## 12.2 Generic Scheme Model

```text
Actor
  -> Goal
  -> Target
  -> Requirements
  -> Recruit Agents
  -> Pay Costs
  -> Progress
  -> Detection Checks
  -> Counterplay
  -> Trigger
  -> Playable Event / Outcome
  -> Evidence
  -> Consequences
```

## 12.3 Scheme Examples

- Assassination

- Kidnapping

- Sabotage

- Relic theft

- Blackmail

- Rumor spreading

- Political manipulation

- Spying

- Seduction

- Marriage interference

- Faction interference

- Monster summoning

- Forbidden ritual

## 12.4 Playable Consequences

Important schemes should create playable situations whenever practical.

| Scheme | Preferred Gameplay Expression |

| --- | --- |

| Assassination | Ambush or survival encounter with evidence trail. |

| Kidnapping | Capture event followed by rescue, negotiation, or counter-scheme. |

| Summon Monster | Creature appears on expedition or map as a persistent threat. |

| Relic Theft | Ownership transfer, investigation, recovery expedition. |

| Sabotage | Modified encounter conditions or damaged location with visible repair path. |

## 12.5 Intelligence Network

Houses receive incomplete and potentially false information.

```text
Stage 1: "Something is being planned."
Stage 2: "Your heir may be a target."
Stage 3: "Evidence points toward House Blackwood."
Stage 4: "The likely plan is to release a captured beast."
```

Intelligence can be wrong, fabricated, intentionally leaked, or manipulated by double agents.

## 12.6 Secrets

Secrets can be discovered, traded, exposed, fabricated, sold, inherited, or used for leverage.
    They should be first-class entities or structured records with provenance.

# 13. Organizations, Factions & Rival Houses

## 13.1 Generic Organization System

The engine should not assume all groups are Houses. The same framework supports guilds, cults, kingdoms, towns, criminal groups,
    monster factions, religious orders, and procedurally generated organizations.

## 13.2 Organization State

- Resources

- Influence per target

- Reputation per audience

- Knowledge and secrets

- Members

- Territory or presence

- Capabilities

- Goals

- Relationships with other organizations

## 13.3 House Identity

Houses should develop identity through repeated behavior rather than selecting a fixed subclass.

```text
Repeated occult actions
  -> history tags
  -> higher occult capability weight
  -> new rituals / creature handling opportunities

Repeated diplomacy
  -> political contacts
  -> stronger alliance / influence opportunities

Repeated monster hunting
  -> hunting reputation
  -> specialist recruitment
  -> monster knowledge
```

## 13.4 Rivalry and Feud

```text
Disagreement
  -> Rivalry
  -> Hostility
  -> Feud
  -> Dormant Feud
  -> Reactivated Feud
  -> Reconciliation or Escalation
```

Feuds may persist across generations, but descendants should not be forced to inherit hatred.

## 13.5 Anti-Snowball Principle

Powerful Houses keep their real advantages, but power increases visibility, obligations, risk, political exposure, and enemy attention.

> Power creates opportunity, and opportunity creates risk.

# 14. Chapter Time, Aging & Server Lifecycle

## 14.1 Chapter-Based Time

Characters should not continuously age in real-world time. Aging occurs primarily at server-wide Chapter transitions.

```text
Chapter Begins
  -> Active Stories Selected / Triggered
  -> Players Adventure / Scheme / Investigate
  -> Stories Advance / Stall / Regress
  -> Some Stories Escalate
  -> Crisis Conditions Trigger
  -> Finale Opportunities
  -> Resolutions / Unresolved Carry-Forward
  -> Consequences Applied
  -> Interlude
  -> Years Pass
  -> Characters Age
  -> Children Grow
  -> Retirements Evaluated
  -> Organizations Update
  -> Dormant Stories Evaluated
  -> New Triggers Evaluated
  -> Next Chapter
```

## 14.2 Interlude Rules

Important player-facing changes should not be silently simulated when they materially affect dynasty identity.
    Major marriages, leadership changes, inheritance disputes, and extinction threats should generate interactive events.

## 14.3 Retirement

Retirement changes a character's role rather than deleting them. Retired heroes may become mentors, advisors, trainers,
    political actors, scheme participants, or emergency combatants.

## 14.4 Chronicle Completion

A Chronicle eventually reaches a final long-form server conflict. The final state is archived as a Completed Chronicle,
    preserving world history, family trees, extinct Houses, legendary heroes, important battles, and outcomes.

# 15. Multiplayer Model

## 15.1 Modes

- Live co-op expeditions.

- Solo expeditions.

- Asynchronous Companion heroes.

- Indirect PvPvE through schemes and rivalry systems.

## 15.2 Flexible Party Ownership

A tactical party contains approximately 4–6 heroes regardless of player count.

```text
1 player -> controls full party
2 players -> split party
3 players -> split party
4+ players -> one or more heroes each
```

## 15.3 Borrowed Heroes

Asynchronous Companion heroes owned by another player require protection rules so an offline player cannot lose their bloodline
    because someone else used the character irresponsibly. Exact protection model remains open, but should reduce or redirect permanent-death risk.

## 15.4 Rivalry Rule

> Rival players may create danger, cost, delay, injury risk, political consequences, or difficult encounters.
    They should not have a single-click mechanism that irreversibly deletes months of another player's progress without active counterplay.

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

# 19. Recommended Implementation Milestones

## Milestone 1 — Tactical Prototype

- Grid map

- Movement

- 2-action economy

- Enemy AI

- Environmental interactions

- Downed/death-save loop

## Milestone 2 — Persistent Heroes

- Hero data model

- Archetypes

- Trait queue

- Permanent injuries

- Modular body-state representation

- Save/load

## Milestone 3 — Procedural Strategic Map

- Region/site graph generation

- Site states

- Travel

- Expedition launch

- Story Advance/Stall/Regress

## Milestone 4 — Generic Story Engine

- Story state machine

- Data-driven conditions

- Dormancy/reactivation

- Consequences

- Follow-up hooks

## Milestone 5 — Character Social Simulation

- Relationships

- Personality

- Goals

- Narrative Weight

- Secrets

## Milestone 6 — Dynasties

- Family graph

- Marriage/partnership model

- Children

- Inheritance

- Succession

- Extinction/new House founding

## Milestone 7 — Organizations & Schemes

- Generic organizations

- Resources

- Influence

- Capabilities

- Hidden schemes

- Intel stages

- Evidence and counterplay

## Milestone 8 — Multiplayer Server

- Authoritative server

- Player accounts/Houses

- Party formation

- Shared team phase networking

- Reconnect/resume

- Async companions

## Milestone 9 — Chapter Time & Long Chronicle

- Chapter transitions

- Aging

- Retirement

- Dormant story processing

- Server-wide story crises

- Chronicle archival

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

# 21. Initial Non-Goals

- Massively real-time open-world movement.

- Real-time tactical combat.

- Direct unrestricted PvP permadeath.

- Perfect deterministic character builds.

- Every NPC running full AI simulation every server tick.

- Hard-coded campaign stories that require identical outcomes on every server.

- Pure spreadsheet schemes with no player-facing consequences for major events.

# 22. Open Design Questions

1. Select the mobile TypeScript client technology. The client must support a touch-first 2D tactical UI and should not own canonical simulation rules.

2. Exact player count per Chronicle server.

3. Exact maximum party size.

4. How asynchronous borrowed heroes are protected from permanent death.

5. How long one Chapter lasts in real-world time.

6. Whether chapter advancement is automatic, voted, threshold-based, or administrator-controlled.

7. How marriage between two player Houses is negotiated when both players have agency.

8. Whether children are generated during interludes only or can be born during active chapters.

9. How inheritance rules differ between Houses.

10. How deep equipment crafting should be.

11. Exact visual pipeline for modular 2D character parts and combat animation.

12. Whether the shared guild is one server-wide organization or one of many possible player-created organizations.

13. How Chronicle completion is triggered.

14. Whether completed Chronicles are permanently browseable by all former participants.

# 23. Coding AI Handoff Instructions

> Do not attempt to implement the entire game in one pass. Treat this document as the target architecture and implement the milestones incrementally.

## 23.1 Required Repository Documentation

When the repository is created, split this specification into agent-friendly source documents:

```text
CLAUDE.md
docs/
  ARCHITECTURE.md
  MVP.md
  MILESTONE-01.md
  MILESTONE-02.md
  ...
```

- CLAUDE.md: hard design invariants, deterministic-simulation rules, client/core separation, combat→domain-events boundary,
  and the instruction to implement one milestone at a time.

- ARCHITECTURE.md: domain modules, TypeScript monorepo/package structure, event boundaries, persistence approach, and networking direction.

- MVP.md: the vertical slice and overall prototype scope.

- MILESTONE-01.md: exact acceptance criteria, test names, placeholder combat values, trait schema, and injury schema.

## 23.2 First Coding-AI Task Must Be Planning-Only

> The first repository task must not implement gameplay. It must inspect or create the TypeScript monorepo structure, confirm package boundaries, produce the Milestone 1 implementation plan, define command/event unions, choose and document the seeded PRNG strategy, choose the runtime schema validator, and verify that trait and injury schemas map cleanly to validated TypeScript data. Gameplay implementation begins only after that plan is reviewed.

Recommended workflow for a coding AI:

1. Inspect the existing repository, language, engine, networking stack, and project conventions.

2. Create an implementation plan for Milestone 1 only.

3. Define clean domain models before UI.

4. Keep tactical, story, character, dynasty, and organization logic in independent modules with explicit interfaces.

5. Write deterministic tests for all core state transitions.

6. Avoid embedding final lore or content in engine logic.

7. Use data-driven definitions for traits, injuries, stories, actions, and organizations wherever practical.

8. Prefer event-driven simulation over large per-frame global scans.

9. Persist stable IDs for every long-lived entity.

10. Before each milestone, confirm the prior milestone is playable and covered by tests.

## Suggested Domain Modules

```text
chronicle/
world/
story/
expedition/
combat/
characters/
traits/
injuries/
relationships/
dynasty/
organizations/
schemes/
intelligence/
multiplayer/
persistence/
content/
tests/
```

## 23.3 TypeScript Implementation Guidance

- Keep packages/simulation framework-free and side-effect-light.

- Represent commands and domain events as discriminated unions with exhaustive handling.

- Use a seeded PRNG passed explicitly into simulation functions; never call Math.random() in canonical code.

- Validate external JSON/content/network data at runtime before it reaches simulation logic.

- Use property-based testing for map connectivity, family-graph validity, illegal state transitions, and replay determinism.

- Keep client rendering state separate from canonical simulation state.

- Design mobile controls and layout independently from game rules so the client technology can evolve without rewriting the simulation.

- Persist snapshots plus append-only important domain events; version serialized formats.

## Most Important Engineering Boundary

Tactical combat should emit domain events and consequences. It should not directly modify dynasty politics, story progression,
    or organization relationships through tightly coupled calls. Other systems should consume the resulting events.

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

This boundary is critical for keeping the project maintainable as the simulation grows.
