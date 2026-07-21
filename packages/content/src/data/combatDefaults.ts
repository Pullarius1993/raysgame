import type { CombatDefaults } from "@tdc/schemas";

/** Locked Milestone 1 tuning values from docs/MILESTONE-01.md. All combat/death-save magic numbers live here. */
export const combatDefaults: CombatDefaults = {
  grid: "Square",
  partySize: 4,
  actionsPerHero: 2,
  baseMoveTilesPerAction: 4,
  baseHeroHp: 10,
  baseEnemyHp: 8,
  basicMeleeRangeTiles: 1,
  basicRangedRangeTiles: 6,
  basicAttackDamage: 3,
  coverBlocksLineOfSight: true,

  deathSave: {
    successThreshold: 10,
    successesToStabilize: 3,
    failuresToDie: 3,
    modifiers: {
      age50to64: -1,
      age65Plus: -2,
      perMajorInjury: -1,
      bleeding: -2,
      poisoned: -1,
      protectedByAlly: 1,
      medicalTrait: 2,
      highQualityAid: 2,
    },
    additionalDamageWhileDownedAutoFailures: 1,
  },

  traitDraw: {
    choiceCount: 3,
  },

  leveling: {
    xpPerEnemyDefeated: 25,
    xpPerLevel: 100,
  },

  mapGeneration: {
    width: 12,
    height: 12,
    wallDensityBasisPoints: 1800,
    coverObjectCount: 4,
    collapsingFloorTileCount: 1,
    flammablePatchSize: 5,
  },
};
