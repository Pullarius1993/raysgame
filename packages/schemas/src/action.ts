import { z } from "zod";
import { SpellEffectSchema } from "./spellEffect.js";

export const ActionKind = z.enum(["Move", "MeleeAttack", "RangedAttack", "Ability", "Interact"]);

export const ActionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: ActionKind,
  actionPointCost: z.number().int().positive(),
  range: z.number().int().nonnegative().default(0),
  requiresLineOfSight: z.boolean().default(false),
  resourceCosts: z
    .array(
      z.object({
        resourceId: z.string().min(1),
        amount: z.number().int().positive(),
      }),
    )
    .default([]),
  /** Only meaningful for kind: "Ability" actions ("spells"); composes custom per-spell/per-terrain behavior. */
  effects: z.array(SpellEffectSchema).default([]),
});

export type ActionDef = z.infer<typeof ActionSchema>;
