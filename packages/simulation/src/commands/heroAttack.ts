import { isActionGrantedToHero } from "../hero/index.js";
import { isActionDisabledByInjury } from "../injury/index.js";
import { awardXpToHero } from "../leveling/index.js";
import { manhattanDistance } from "../manhattanDistance.js";
import { hasLineOfSight } from "../pathfinding/lineOfSight.js";
import type { RngState } from "../rng/index.js";
import { applyExpeditionOutcome } from "../story/index.js";
import type { HeroAttackCommand } from "../types/command.js";
import type { ContentBundle } from "../types/contentBundle.js";
import type { DomainEvent } from "../types/domainEvent.js";
import type { EncounterState } from "../types/encounter.js";
import type { Hero } from "../types/hero.js";
import type { SimulationState } from "../types/simulationState.js";
import type { CommandResult } from "./types.js";

export function handleHeroAttack(
  state: SimulationState,
  rng: RngState,
  command: HeroAttackCommand,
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
      `HeroAttack is only legal during the HeroTeam phase, current phase is ${state.encounter.phase}.`,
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
  if (!action || (action.kind !== "MeleeAttack" && action.kind !== "RangedAttack")) {
    return reject("UnknownEntity", `Unknown attack actionId "${command.actionId}".`);
  }
  if (!isActionGrantedToHero(hero, action.id, content)) {
    return reject(
      "UnknownEntity",
      `Hero "${hero.id}" does not have access to attack "${action.id}".`,
    );
  }
  if (isActionDisabledByInjury(hero, action.id, content)) {
    return reject("UnknownEntity", `Hero "${hero.id}"'s injuries prevent using "${action.id}".`);
  }

  const target = state.encounter.enemies.find(
    (candidate) => candidate.id === command.targetId && candidate.status === "Active",
  );
  if (!target) {
    return reject(
      "UnknownEntity",
      `No active enemy with id "${command.targetId}" in the active encounter.`,
    );
  }

  const distance = manhattanDistance(hero.position, target.position);
  if (distance > action.range) {
    return reject(
      "OutOfRange",
      `Target is farther than the ${action.range}-tile range of "${action.id}".`,
    );
  }
  if (
    action.requiresLineOfSight &&
    !hasLineOfSight(state.activeMap, hero.position, target.position)
  ) {
    return reject("UnreachableTile", "Line of sight to the target is blocked.");
  }

  const damage = content.combatDefaults.basicAttackDamage;
  const targetRemainingHp = Math.max(0, target.currentHp - damage);

  const events: DomainEvent[] = [
    {
      type: "AttackResolved",
      attackerId: hero.id,
      targetId: target.id,
      actionId: action.id,
      damage,
      targetRemainingHp,
    },
  ];

  let attackingHero: Hero = {
    ...hero,
    actionsRemaining: hero.actionsRemaining - action.actionPointCost,
  };
  let workingRng = rng;

  if (targetRemainingHp <= 0) {
    events.push({ type: "EnemyDefeated", enemyId: target.id, killedByHeroId: hero.id });
    const xpOutcome = awardXpToHero(
      attackingHero,
      content.combatDefaults.leveling.xpPerEnemyDefeated,
      content,
      workingRng,
    );
    attackingHero = xpOutcome.hero;
    workingRng = xpOutcome.rng;
    events.push(...xpOutcome.events);
  }

  const updatedEncounter: EncounterState = {
    ...state.encounter,
    heroes: state.encounter.heroes.map((candidate) =>
      candidate.id === hero.id ? attackingHero : candidate,
    ),
    enemies: state.encounter.enemies.map((candidate) =>
      candidate.id === target.id
        ? {
            ...candidate,
            currentHp: targetRemainingHp,
            status: targetRemainingHp <= 0 ? "Dead" : "Active",
          }
        : candidate,
    ),
  };

  const outcome = applyExpeditionOutcome(state.expeditionOutcome, updatedEncounter);
  events.push(...outcome.events);

  return {
    state: {
      ...state,
      encounter: updatedEncounter,
      expeditionOutcome: outcome.expeditionOutcome,
    },
    rng: workingRng,
    events,
  };
}
