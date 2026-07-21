import { generateTacticalMap } from "../mapGeneration/index.js";
import { isPassable } from "../mapGeneration/tileGrid.js";
import { type RngState, forkRng } from "../rng/index.js";
import type {
  ExpeditionEnemySpec,
  ExpeditionHeroSpec,
  StartExpeditionCommand,
} from "../types/command.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Enemy } from "../types/enemy.js";
import type { Hero } from "../types/hero.js";
import type { SimulationState } from "../types/simulationState.js";
import type { Tile } from "../types/tile.js";
import type { CommandResult } from "./types.js";

function validateArchetypes(
  specs: readonly (ExpeditionHeroSpec | ExpeditionEnemySpec)[],
  content: ContentBundle,
  kind: "hero" | "enemy",
): { reason: "UnknownEntity"; message: string } | undefined {
  for (const spec of specs) {
    const exists = content.archetypes.some((archetype) => archetype.id === spec.archetypeId);
    if (!exists) {
      return {
        reason: "UnknownEntity",
        message: `Unknown archetypeId "${spec.archetypeId}" for ${kind} "${spec.id}"`,
      };
    }
  }
  return undefined;
}

export function handleStartExpedition(
  state: SimulationState,
  rng: RngState,
  command: StartExpeditionCommand,
  content: ContentBundle,
): CommandResult {
  if (state.activeMap !== null || state.encounter !== null) {
    return {
      state,
      rng,
      events: [],
      rejection: {
        rejected: true,
        reason: "WrongPhase",
        message: "An expedition is already active; end it before starting another.",
      },
    };
  }

  const heroRejection = validateArchetypes(command.heroes, content, "hero");
  if (heroRejection) {
    return { state, rng, events: [], rejection: { rejected: true, ...heroRejection } };
  }
  const enemyRejection = validateArchetypes(command.enemies, content, "enemy");
  if (enemyRejection) {
    return { state, rng, events: [], rejection: { rejected: true, ...enemyRejection } };
  }

  const mapRng = forkRng(rng, `world-generation:${command.siteId}`);
  const { map, rng: rngAfterMap } = generateTacticalMap(
    mapRng,
    content.combatDefaults.mapGeneration,
  );

  const passableTiles = map.tiles.filter(isPassable);
  const heroSpawnTiles = passableTiles.slice(0, command.heroes.length);
  const enemySpawnTiles =
    command.enemies.length > 0 ? passableTiles.slice(-command.enemies.length) : [];

  const overlap = heroSpawnTiles.some((heroTile) =>
    enemySpawnTiles.some((enemyTile) => enemyTile === heroTile),
  );
  if (
    overlap ||
    heroSpawnTiles.length < command.heroes.length ||
    enemySpawnTiles.length < command.enemies.length
  ) {
    throw new Error(
      `Not enough distinct passable tiles to spawn ${command.heroes.length} heroes and ${command.enemies.length} enemies on a ${map.width}x${map.height} map`,
    );
  }

  const spawnEntity = <T extends { id: string; archetypeId: string }>(
    spec: T,
    tile: Tile,
    maxHp: number,
  ) => ({
    id: spec.id,
    archetypeId: spec.archetypeId,
    position: tile.coord,
    maxHp,
    currentHp: maxHp,
  });

  const initialStats = (archetypeId: string): Record<string, number> => {
    const archetype = content.archetypes.find((candidate) => candidate.id === archetypeId);
    const stats: Record<string, number> = {};
    for (const statBlock of archetype?.baseStats ?? []) {
      stats[statBlock.stat] = statBlock.value;
    }
    return stats;
  };

  const heroes: Hero[] = command.heroes.map((spec, index) => ({
    ...spawnEntity(spec, heroSpawnTiles[index] as Tile, content.combatDefaults.baseHeroHp),
    actionsRemaining: content.combatDefaults.actionsPerHero,
    status: "Active",
    deathSaveSuccesses: 0,
    deathSaveFailures: 0,
    stats: initialStats(spec.archetypeId),
    injuryIds: [],
    traitIds: [],
    pendingTraitOfferIds: [],
    xp: 0,
    level: 1,
  }));

  const enemies: Enemy[] = command.enemies.map((spec, index) => ({
    ...spawnEntity(spec, enemySpawnTiles[index] as Tile, content.combatDefaults.baseEnemyHp),
    status: "Active",
  }));

  return {
    state: {
      ...state,
      activeMap: map,
      encounter: { phase: "HeroTeam", roundNumber: 1, heroes, enemies, siteId: command.siteId },
      expeditionOutcome: null,
    },
    rng: rngAfterMap,
    events: [
      {
        type: "MapGenerated",
        seed: command.siteId,
        width: map.width,
        height: map.height,
        tiles: map.tiles,
      },
    ],
  };
}
