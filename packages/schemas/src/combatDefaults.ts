import { z } from "zod";

export const CombatDefaultsSchema = z.object({
  grid: z.literal("Square"),
  partySize: z.number().int().positive(),
  actionsPerHero: z.number().int().positive(),
  baseMoveTilesPerAction: z.number().int().positive(),
  baseHeroHp: z.number().int().positive(),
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
});

export type CombatDefaults = z.infer<typeof CombatDefaultsSchema>;
