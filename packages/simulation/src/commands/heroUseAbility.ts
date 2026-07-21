import { applyDamageWhileDowned } from "../deathSave/index.js";
import { assertNever } from "../exhaustive.js";
import { isActionDisabledByInjury } from "../injury/index.js";
import { manhattanDistance } from "../manhattanDistance.js";
import { hasLineOfSight } from "../pathfinding/lineOfSight.js";
import type { RngState } from "../rng/index.js";
import {
  destroyCoverTile,
  extinguishTile,
  igniteTile,
  triggerHazardTile,
} from "../terrain/terrainEffects.js";
import { tileAt, withTileUpdated } from "../terrain/tileMutation.js";
import type { HeroUseAbilityCommand } from "../types/command.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { DomainEvent } from "../types/domainEvent.js";
import type { Hero } from "../types/hero.js";
import type { SimulationState } from "../types/simulationState.js";
import type { TacticalMap } from "../types/tile.js";
import type { CommandResult } from "./types.js";

export function handleHeroUseAbility(
  state: SimulationState,
  rng: RngState,
  command: HeroUseAbilityCommand,
  content: ContentBundle,
): CommandResult {
  const reject = (
    reason:
      | "WrongPhase"
      | "UnknownEntity"
      | "NoActionsRemaining"
      | "OutOfRange"
      | "UnreachableTile",
    message: string,
  ): CommandResult => ({ state, rng, events: [], rejection: { rejected: true, reason, message } });

  if (!state.encounter || !state.activeMap) {
    return reject("WrongPhase", "No active expedition/encounter.");
  }
  if (state.encounter.phase !== "HeroTeam") {
    return reject(
      "WrongPhase",
      `HeroUseAbility is only legal during the HeroTeam phase, current phase is ${state.encounter.phase}.`,
    );
  }

  const hero = state.encounter.heroes.find((candidate) => candidate.id === command.heroId);
  if (!hero) {
    return reject("UnknownEntity", `No hero with id "${command.heroId}" in the active encounter.`);
  }
  if (hero.status !== "Active") {
    return reject("NoActionsRemaining", `Hero "${hero.id}" is ${hero.status} and cannot act.`);
  }
  if (hero.actionsRemaining < 1) {
    return reject("NoActionsRemaining", `Hero "${hero.id}" has no actions remaining this phase.`);
  }

  const action = content.actions.find((candidate) => candidate.id === command.actionId);
  if (!action || action.kind !== "Ability") {
    return reject("UnknownEntity", `Unknown ability actionId "${command.actionId}".`);
  }

  const archetype = content.archetypes.find((candidate) => candidate.id === hero.archetypeId);
  if (!archetype || !archetype.startingActions.includes(action.id)) {
    return reject(
      "UnknownEntity",
      `Hero "${hero.id}" does not have access to ability "${action.id}".`,
    );
  }
  if (isActionDisabledByInjury(hero, action.id, content)) {
    return reject("UnknownEntity", `Hero "${hero.id}"'s injuries prevent using "${action.id}".`);
  }

  const targetHero = command.targetId
    ? state.encounter.heroes.find((candidate) => candidate.id === command.targetId)
    : undefined;
  if (command.targetId && !targetHero) {
    return reject(
      "UnknownEntity",
      `No target with id "${command.targetId}" in the active encounter.`,
    );
  }

  const targetPoint = command.targetTile ?? targetHero?.position;
  if (!targetPoint) {
    return reject("UnknownEntity", "HeroUseAbility requires a targetId or targetTile.");
  }

  const distance = manhattanDistance(hero.position, targetPoint);
  if (distance > action.range) {
    return reject(
      "OutOfRange",
      `Target is farther than the ${action.range}-tile range of "${action.id}".`,
    );
  }
  if (action.requiresLineOfSight && !hasLineOfSight(state.activeMap, hero.position, targetPoint)) {
    return reject("UnreachableTile", "Line of sight to the target is blocked.");
  }

  let workingMap: TacticalMap = state.activeMap;
  let workingHeroes: readonly Hero[] = state.encounter.heroes;
  const events: DomainEvent[] = [];

  for (const effect of action.effects) {
    switch (effect.kind) {
      case "Damage": {
        if (!targetHero) break;
        const current = workingHeroes.find((candidate) => candidate.id === targetHero.id);
        if (!current) break;
        const wasDowned = current.status === "Downed";
        const targetRemainingHp = Math.max(0, current.currentHp - effect.amount);
        workingHeroes = workingHeroes.map((candidate) =>
          candidate.id === current.id ? { ...candidate, currentHp: targetRemainingHp } : candidate,
        );
        events.push({
          type: "AbilityEffectApplied",
          heroId: hero.id,
          actionId: action.id,
          effect: "Damage",
          targetId: current.id,
          amount: effect.amount,
          targetRemainingHp,
        });
        if (wasDowned) {
          const damagedHero = workingHeroes.find(
            (candidate) => candidate.id === current.id,
          ) as Hero;
          const downedOutcome = applyDamageWhileDowned(damagedHero, content);
          workingHeroes = workingHeroes.map((candidate) =>
            candidate.id === current.id ? downedOutcome.hero : candidate,
          );
          events.push(...downedOutcome.events);
        }
        break;
      }
      case "Heal": {
        if (!targetHero) break;
        const current = workingHeroes.find((candidate) => candidate.id === targetHero.id);
        if (!current) break;
        const targetCurrentHp = Math.min(current.maxHp, current.currentHp + effect.amount);
        workingHeroes = workingHeroes.map((candidate) =>
          candidate.id === current.id ? { ...candidate, currentHp: targetCurrentHp } : candidate,
        );
        events.push({
          type: "AbilityEffectApplied",
          heroId: hero.id,
          actionId: action.id,
          effect: "Heal",
          targetId: current.id,
          amount: effect.amount,
          targetCurrentHp,
        });
        break;
      }
      case "Ignite": {
        if (!command.targetTile) break;
        const tile = tileAt(workingMap, command.targetTile);
        const outcome = tile ? igniteTile(tile) : { applied: false as const };
        if (outcome.applied) {
          workingMap = withTileUpdated(workingMap, command.targetTile, outcome.updatedTile);
          events.push({
            type: "AbilityEffectApplied",
            heroId: hero.id,
            actionId: action.id,
            effect: "Ignite",
            tile: command.targetTile,
          });
        }
        break;
      }
      case "Extinguish": {
        if (!command.targetTile) break;
        const tile = tileAt(workingMap, command.targetTile);
        const outcome = tile ? extinguishTile(tile) : { applied: false as const };
        if (outcome.applied) {
          workingMap = withTileUpdated(workingMap, command.targetTile, outcome.updatedTile);
          events.push({
            type: "AbilityEffectApplied",
            heroId: hero.id,
            actionId: action.id,
            effect: "Extinguish",
            tile: command.targetTile,
          });
        }
        break;
      }
      case "DestroyCover": {
        if (!command.targetTile) break;
        const tile = tileAt(workingMap, command.targetTile);
        const outcome = tile ? destroyCoverTile(tile) : { applied: false as const };
        if (outcome.applied) {
          workingMap = withTileUpdated(workingMap, command.targetTile, outcome.updatedTile);
          events.push({
            type: "AbilityEffectApplied",
            heroId: hero.id,
            actionId: action.id,
            effect: "DestroyCover",
            tile: command.targetTile,
          });
        }
        break;
      }
      case "TriggerHazard": {
        if (!command.targetTile) break;
        const tile = tileAt(workingMap, command.targetTile);
        const outcome = tile ? triggerHazardTile(tile) : { applied: false as const };
        if (outcome.applied) {
          workingMap = withTileUpdated(workingMap, command.targetTile, outcome.updatedTile);
          events.push({
            type: "AbilityEffectApplied",
            heroId: hero.id,
            actionId: action.id,
            effect: "TriggerHazard",
            tile: command.targetTile,
          });
        }
        break;
      }
      default:
        assertNever(effect);
    }
  }

  const finalHeroes = workingHeroes.map((candidate) =>
    candidate.id === hero.id
      ? { ...candidate, actionsRemaining: candidate.actionsRemaining - action.actionPointCost }
      : candidate,
  );

  return {
    state: {
      ...state,
      activeMap: workingMap,
      encounter: { ...state.encounter, heroes: finalHeroes },
    },
    rng,
    events,
  };
}
