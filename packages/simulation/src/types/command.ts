import type { EntityId, TileCoord } from "./ids.js";

export type ExpeditionHeroSpec = {
  readonly id: EntityId;
  readonly archetypeId: string;
};

/** Same shape as ExpeditionHeroSpec today; kept as its own alias since enemy stat blocks are likely to diverge later. */
export type ExpeditionEnemySpec = {
  readonly id: EntityId;
  readonly archetypeId: string;
};

export type StartExpeditionCommand = {
  readonly type: "StartExpedition";
  readonly siteId: EntityId;
  /**
   * Milestone 1 has no persistent hero roster/creation system yet, so the command carries enough
   * to instantiate heroes from content.archetypes directly rather than referencing pre-existing
   * entities. Enemies are instantiated the same way, from the same archetype pool.
   */
  readonly heroes: readonly ExpeditionHeroSpec[];
  readonly enemies: readonly ExpeditionEnemySpec[];
};

export type HeroMoveCommand = {
  readonly type: "HeroMove";
  readonly heroId: EntityId;
  readonly destination: TileCoord;
};

export type HeroAttackCommand = {
  readonly type: "HeroAttack";
  readonly heroId: EntityId;
  readonly actionId: string;
  readonly targetId: EntityId;
};

export type HeroUseAbilityCommand = {
  readonly type: "HeroUseAbility";
  readonly heroId: EntityId;
  readonly actionId: string;
  readonly targetId?: EntityId;
  readonly targetTile?: TileCoord;
};

export type HeroInteractCommand = {
  readonly type: "HeroInteract";
  readonly heroId: EntityId;
  readonly interactionId: string;
  readonly targetTile: TileCoord;
};

export type EndHeroTeamPhaseCommand = {
  readonly type: "EndHeroTeamPhase";
};

export type ChooseTraitCommand = {
  readonly type: "ChooseTrait";
  readonly heroId: EntityId;
  readonly traitId: string;
};

export type Command =
  | StartExpeditionCommand
  | HeroMoveCommand
  | HeroAttackCommand
  | HeroUseAbilityCommand
  | HeroInteractCommand
  | EndHeroTeamPhaseCommand
  | ChooseTraitCommand;
