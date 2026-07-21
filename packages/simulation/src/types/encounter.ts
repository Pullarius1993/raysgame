import type { Hero } from "./hero.js";

export type EncounterPhase = "HeroTeam" | "EnemyPhase";

export type EncounterState = {
  readonly phase: EncounterPhase;
  readonly roundNumber: number;
  readonly heroes: readonly Hero[];
};
