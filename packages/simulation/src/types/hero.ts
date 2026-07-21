import type { EntityId, TileCoord } from "./ids.js";

export type HeroStatus = "Active" | "Downed" | "Stabilized" | "Dead";

export type Hero = {
  readonly id: EntityId;
  readonly archetypeId: string;
  readonly position: TileCoord;
  readonly maxHp: number;
  readonly currentHp: number;
  readonly actionsRemaining: number;
  readonly status: HeroStatus;
  readonly deathSaveSuccesses: number;
  readonly deathSaveFailures: number;
  /** Seeded from the archetype's baseStats at spawn; injuries permanently modify entries here. */
  readonly stats: Readonly<Record<string, number>>;
  /** Append-only; permanent injuries are never removed within an encounter. */
  readonly injuryIds: readonly string[];
};
