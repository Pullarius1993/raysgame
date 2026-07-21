import { generateTacticalMap } from "../mapGeneration/index.js";
import { isPassable } from "../mapGeneration/tileGrid.js";
import { type RngState, forkRng } from "../rng/index.js";
import type { StartExpeditionCommand } from "../types/command.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { Hero } from "../types/hero.js";
import type { SimulationState } from "../types/simulationState.js";
import type { CommandResult } from "./types.js";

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

  for (const heroSpec of command.heroes) {
    const archetypeExists = content.archetypes.some(
      (archetype) => archetype.id === heroSpec.archetypeId,
    );
    if (!archetypeExists) {
      return {
        state,
        rng,
        events: [],
        rejection: {
          rejected: true,
          reason: "UnknownEntity",
          message: `Unknown archetypeId "${heroSpec.archetypeId}" for hero "${heroSpec.id}"`,
        },
      };
    }
  }

  const mapRng = forkRng(rng, `world-generation:${command.siteId}`);
  const { map, rng: rngAfterMap } = generateTacticalMap(
    mapRng,
    content.combatDefaults.mapGeneration,
  );

  const spawnTiles = map.tiles.filter(isPassable).slice(0, command.heroes.length);
  const heroes: Hero[] = command.heroes.map((heroSpec, index) => {
    const spawnTile = spawnTiles[index];
    if (!spawnTile) {
      throw new Error(
        `Not enough passable tiles to spawn ${command.heroes.length} heroes on a ${map.width}x${map.height} map`,
      );
    }
    return {
      id: heroSpec.id,
      archetypeId: heroSpec.archetypeId,
      position: spawnTile.coord,
      maxHp: content.combatDefaults.baseHeroHp,
      currentHp: content.combatDefaults.baseHeroHp,
      actionsRemaining: content.combatDefaults.actionsPerHero,
      status: "Active",
    };
  });

  return {
    state: {
      ...state,
      activeMap: map,
      encounter: { phase: "HeroTeam", roundNumber: 1, heroes },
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
