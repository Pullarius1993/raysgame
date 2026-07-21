import type { EntityId, TileCoord } from "./ids.js";
import type { Tile } from "./tile.js";

export type MapGeneratedEvent = {
  readonly type: "MapGenerated";
  /** Descriptor of what produced this map, e.g. the expedition's siteId. Not the Chronicle root seed. */
  readonly seed: string;
  readonly width: number;
  readonly height: number;
  readonly tiles: readonly Tile[];
};

export type HeroMovedEvent = {
  readonly type: "HeroMoved";
  readonly heroId: EntityId;
  readonly from: TileCoord;
  readonly to: TileCoord;
  readonly actionsSpent: number;
};

export type AttackResolvedEvent = {
  readonly type: "AttackResolved";
  readonly attackerId: EntityId;
  readonly targetId: EntityId;
  readonly actionId: string;
  readonly damage: number;
  readonly targetRemainingHp: number;
};

export type HeroDownedEvent = {
  readonly type: "HeroDowned";
  readonly heroId: EntityId;
};

export type DeathSaveRolledEvent = {
  readonly type: "DeathSaveRolled";
  readonly heroId: EntityId;
  readonly roll: number;
  readonly modifierTotal: number;
  readonly total: number;
  readonly success: boolean;
  readonly successCount: number;
  readonly failureCount: number;
};

export type HeroStabilizedEvent = {
  readonly type: "HeroStabilized";
  readonly heroId: EntityId;
};

export type HeroDiedEvent = {
  readonly type: "HeroDied";
  readonly heroId: EntityId;
};

export type InjuryAppliedEvent = {
  readonly type: "InjuryApplied";
  readonly heroId: EntityId;
  readonly injuryId: string;
};

export type TraitChosenEvent = {
  readonly type: "TraitChosen";
  readonly heroId: EntityId;
  readonly traitId: string;
  readonly offeredTraitIds: readonly string[];
};

export type StoryOutcomeSetEvent = {
  readonly type: "StoryOutcomeSet";
  readonly storyId: EntityId;
  readonly outcome: "Advance" | "Stall" | "Regress";
};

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
