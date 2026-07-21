import { manhattanDistance } from "../manhattanDistance.js";
import { hasLineOfSight } from "../pathfinding/lineOfSight.js";
import { reachableTiles } from "../pathfinding/reachableTiles.js";
import type { RngState } from "../rng/index.js";
import { parseTileCoordKey, tileCoordKey } from "../tileCoordKey.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { DomainEvent } from "../types/domainEvent.js";
import type { EncounterState } from "../types/encounter.js";
import type { Enemy } from "../types/enemy.js";
import type { Hero } from "../types/hero.js";
import type { TacticalMap } from "../types/tile.js";

export type EnemyPhaseResult = {
  readonly heroes: readonly Hero[];
  readonly enemies: readonly Enemy[];
  readonly events: readonly DomainEvent[];
};

/**
 * Simple, deterministic, data-driven Enemy Phase AI (docs/MILESTONE-01.md scope: "simple enemy
 * AI", not the later-milestone goal-driven system in docs/ARCHITECTURE.md §17). Each living enemy,
 * processed in sorted-id order, attacks the nearest Active hero in melee range+LOS, or otherwise
 * moves toward the nearest Active hero. Pure function of its inputs; no rng is consumed since
 * targeting/movement are fully deterministic, tie-broken by distance then coordinate.
 */
export function resolveEnemyPhase(
  map: TacticalMap,
  encounter: EncounterState,
  _rng: RngState,
  content: ContentBundle,
): EnemyPhaseResult {
  let workingHeroes = encounter.heroes;
  let workingEnemies = encounter.enemies;
  const events: DomainEvent[] = [];

  const processingOrder = [...encounter.enemies]
    .filter((enemy) => enemy.status === "Active")
    .map((enemy) => enemy.id)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  if (processingOrder.length === 0) {
    return { heroes: workingHeroes, enemies: workingEnemies, events };
  }

  const meleeAction = content.actions.find((action) => action.id === "basicMeleeAttack");
  if (!meleeAction) {
    throw new Error('Content bundle is missing the required "basicMeleeAttack" action definition.');
  }

  for (const enemyId of processingOrder) {
    const enemy = workingEnemies.find((candidate) => candidate.id === enemyId);
    if (!enemy || enemy.status !== "Active") continue;

    const activeHeroes = workingHeroes.filter((hero) => hero.status === "Active");
    if (activeHeroes.length === 0) break;

    const nearestHero = [...activeHeroes].sort((a, b) => {
      const distanceDelta =
        manhattanDistance(enemy.position, a.position) -
        manhattanDistance(enemy.position, b.position);
      return distanceDelta !== 0 ? distanceDelta : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    })[0] as Hero;

    const distance = manhattanDistance(enemy.position, nearestHero.position);

    if (
      distance <= meleeAction.range &&
      hasLineOfSight(map, enemy.position, nearestHero.position)
    ) {
      const damage = content.combatDefaults.basicAttackDamage;
      const targetRemainingHp = Math.max(0, nearestHero.currentHp - damage);
      workingHeroes = workingHeroes.map((hero) =>
        hero.id === nearestHero.id
          ? {
              ...hero,
              currentHp: targetRemainingHp,
              status: targetRemainingHp <= 0 ? "Downed" : hero.status,
            }
          : hero,
      );
      events.push({
        type: "AttackResolved",
        attackerId: enemy.id,
        targetId: nearestHero.id,
        actionId: meleeAction.id,
        damage,
        targetRemainingHp,
      });
      if (targetRemainingHp <= 0) {
        events.push({ type: "HeroDowned", heroId: nearestHero.id });
      }
      continue;
    }

    const blocked = new Set(
      [...workingHeroes, ...workingEnemies]
        .filter((entity) => entity.id !== enemy.id)
        .map((entity) => tileCoordKey(entity.position)),
    );
    const reachable = reachableTiles(
      map,
      blocked,
      enemy.position,
      content.combatDefaults.baseMoveTilesPerAction,
    );

    const candidates = [...reachable]
      .map(parseTileCoordKey)
      .map((coord) => ({ coord, distance: manhattanDistance(coord, nearestHero.position) }))
      .sort((a, b) => {
        const distanceDelta = a.distance - b.distance;
        if (distanceDelta !== 0) return distanceDelta;
        if (a.coord.y !== b.coord.y) return a.coord.y - b.coord.y;
        return a.coord.x - b.coord.x;
      });

    const best = candidates[0];
    if (best && best.distance < distance) {
      events.push({ type: "EnemyMoved", enemyId: enemy.id, from: enemy.position, to: best.coord });
      workingEnemies = workingEnemies.map((candidate) =>
        candidate.id === enemy.id ? { ...candidate, position: best.coord } : candidate,
      );
    }
  }

  return { heroes: workingHeroes, enemies: workingEnemies, events };
}
