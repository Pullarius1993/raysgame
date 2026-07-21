import type { EntityId, TileCoord } from "./ids.js";

export type StartExpeditionCommand = {
  readonly type: "StartExpedition";
  readonly siteId: EntityId;
  readonly heroIds: readonly EntityId[];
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
