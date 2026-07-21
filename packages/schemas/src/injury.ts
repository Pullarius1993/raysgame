import { z } from "zod";

export const InjurySeverity = z.enum(["Minor", "Major", "Critical"]);

export const InjurySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  severity: InjurySeverity,
  bodySlot: z.string().min(1),
  permanent: z.boolean(),

  deathSaveModifier: z.number().int().default(0),

  statModifiers: z
    .array(
      z.object({
        stat: z.string().min(1),
        delta: z.number().int(),
      }),
    )
    .default([]),

  disabledEquipmentSlots: z.array(z.string()).default([]),
  disabledActions: z.array(z.string()).default([]),
  grantedTraitPoolTags: z.array(z.string()).default([]),

  visualOverrides: z
    .array(
      z.object({
        slot: z.string().min(1),
        replacementLayer: z.string().min(1),
      }),
    )
    .default([]),

  recoveryOptions: z.array(z.string()).default([]),
  storyTags: z.array(z.string()).default([]),
});

export type InjuryDef = z.infer<typeof InjurySchema>;
