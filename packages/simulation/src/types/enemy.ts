import type { EntityId, TileCoord } from "./ids.js";

export type EnemyStatus = "Active" | "Dead";

export type Enemy = {
  readonly id: EntityId;
  readonly archetypeId: string;
  readonly position: TileCoord;
  readonly maxHp: number;
  readonly currentHp: number;
  readonly status: EnemyStatus;
};
