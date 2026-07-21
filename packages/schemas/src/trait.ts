import { z } from "zod";

export const TraitSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  sourceTags: z.array(z.string()).default([]),
  baseWeight: z.number().int().nonnegative(),
  maxStacks: z.number().int().positive().default(1),
  requirements: z.array(z.string()).default([]),
  exclusions: z.array(z.string()).default([]),

  combatModifiers: z
    .array(
      z.object({
        type: z.string().min(1),
        value: z.number().int(),
      }),
    )
    .default([]),

  grantedActions: z.array(z.string()).default([]),

  resourceRules: z
    .array(
      z.object({
        resourceId: z.string().min(1),
        trigger: z.string().min(1),
        delta: z.number().int(),
      }),
    )
    .default([]),

  weightInfluences: z
    .array(
      z.object({
        conditionTag: z.string().min(1),
        weightDelta: z.number().int(),
      }),
    )
    .default([]),

  presentation: z.object({
    description: z.string(),
  }),
});

export type TraitDef = z.infer<typeof TraitSchema>;
