import type { Enemy } from "./enemy.js";
import type { Hero } from "./hero.js";
import type { EntityId } from "./ids.js";

/**
 * "EnemyPhase" exists for forward compatibility (a later slice may need to pause here for
 * multiplayer or a downed-hero decision point), but Milestone 1's EndHeroTeamPhase resolves the
 * whole Enemy Phase and Round Resolution synchronously in one call, so callers never actually
 * observe "EnemyPhase" as a resting state between commands.
 */
export type EncounterPhase = "HeroTeam" | "EnemyPhase";

export type EncounterState = {
  readonly phase: EncounterPhase;
  readonly roundNumber: number;
  readonly heroes: readonly Hero[];
  readonly enemies: readonly Enemy[];
  /** M1 has no persistent story-arc system yet; the site an expedition targets stands in as the storyId for StoryOutcomeSet. */
  readonly siteId: EntityId;
};
