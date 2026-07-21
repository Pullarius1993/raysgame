import type { EntityId, TileCoord } from "./ids.js";

/** "Downed"/"Dead" are part of the union now so the Milestone 1 death-save slice doesn't need a breaking type change. */
export type HeroStatus = "Active" | "Downed" | "Dead";

export type Hero = {
  readonly id: EntityId;
  readonly archetypeId: string;
  readonly position: TileCoord;
  readonly maxHp: number;
  readonly currentHp: number;
  readonly actionsRemaining: number;
  readonly status: HeroStatus;
};
