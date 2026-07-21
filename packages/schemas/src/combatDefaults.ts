import { z } from "zod";

export const CombatDefaultsSchema = z.object({
  grid: z.literal("Square"),
  partySize: z.number().int().positive(),
  actionsPerHero: z.number().int().positive(),
  baseMoveTilesPerAction: z.number().int().positive(),
  baseHeroHp: z.number().int().positive(),
  baseEnemyHp: z.number().int().positive(),
  basicMeleeRangeTiles: z.number().int().positive(),
  basicRangedRangeTiles: z.number().int().positive(),
  basicAttackDamage: z.number().int().positive(),
  coverBlocksLineOfSight: z.boolean(),

  deathSave: z.object({
    successThreshold: z.number().int().positive(),
    successesToStabilize: z.number().int().positive(),
    failuresToDie: z.number().int().positive(),
    modifiers: z.object({
      age50to64: z.number().int(),
      age65Plus: z.number().int(),
      perMajorInjury: z.number().int(),
      bleeding: z.number().int(),
      poisoned: z.number().int(),
      protectedByAlly: z.number().int(),
      medicalTrait: z.number().int(),
      highQualityAid: z.number().int(),
    }),
    additionalDamageWhileDownedAutoFailures: z.number().int().nonnegative(),
  }),

  traitDraw: z.object({
    choiceCount: z.number().int().positive(),
  }),

  leveling: z.object({
    xpPerEnemyDefeated: z.number().int().positive(),
    /** Flat per-level XP threshold for Milestone 1; a real curve is a later-milestone balance concern. */
    xpPerLevel: z.number().int().positive(),
  }),

  mapGeneration: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    /** Basis points (1/100 of a percent out of 10000) chance an interior tile becomes an impassable wall. */
    wallDensityBasisPoints: z.number().int().min(0).max(10000),
    coverObjectCount: z.number().int().nonnegative(),
    collapsingFloorTileCount: z.number().int().nonnegative(),
    /** Size of the single flammable patch (anchor tile plus orthogonal neighbors), capped at 5. */
    flammablePatchSize: z.number().int().nonnegative(),
  }),
});

export type CombatDefaults = z.infer<typeof CombatDefaultsSchema>;
