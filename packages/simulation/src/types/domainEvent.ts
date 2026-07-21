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
  /** True when this is an automatic failure from taking damage while Downed, not an actual d20 roll (roll/modifierTotal/total are 0). */
  readonly automatic: boolean;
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

/**
 * One event per resolved spell-effect primitive (docs/MILESTONE-01-PLAN.md Slice 3 extends the
 * locked event catalog for this). Structured per effect kind so reacting systems never have to
 * parse a free-text summary.
 */
export type AbilityEffectAppliedEvent = {
  readonly type: "AbilityEffectApplied";
  readonly heroId: EntityId;
  readonly actionId: string;
} & (
  | {
      readonly effect: "Damage";
      readonly targetId: EntityId;
      readonly amount: number;
      readonly targetRemainingHp: number;
    }
  | {
      readonly effect: "Heal";
      readonly targetId: EntityId;
      readonly amount: number;
      readonly targetCurrentHp: number;
    }
  | { readonly effect: "Ignite"; readonly tile: TileCoord }
  | { readonly effect: "Extinguish"; readonly tile: TileCoord }
  | { readonly effect: "DestroyCover"; readonly tile: TileCoord }
  | { readonly effect: "TriggerHazard"; readonly tile: TileCoord }
);

/** Named explicitly in CLAUDE.md's Key Engineering Boundary ("Combat produces: ... EnemyDefeated ..."). */
export type EnemyDefeatedEvent = {
  readonly type: "EnemyDefeated";
  readonly enemyId: EntityId;
  readonly killedByHeroId: EntityId;
};

export type EnemyMovedEvent = {
  readonly type: "EnemyMoved";
  readonly enemyId: EntityId;
  readonly from: TileCoord;
  readonly to: TileCoord;
};

export type XpAwardedEvent = {
  readonly type: "XpAwarded";
  readonly heroId: EntityId;
  readonly amount: number;
  readonly totalXp: number;
};

export type HeroLeveledUpEvent = {
  readonly type: "HeroLeveledUp";
  readonly heroId: EntityId;
  readonly newLevel: number;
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
  | StoryOutcomeSetEvent
  | AbilityEffectAppliedEvent
  | EnemyDefeatedEvent
  | EnemyMovedEvent
  | XpAwardedEvent
  | HeroLeveledUpEvent;
