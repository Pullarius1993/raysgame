import { z } from "zod";
import { ActionSchema } from "./action.js";
import { ArchetypeSchema } from "./archetype.js";
import { BodySlotSchema } from "./bodySlot.js";
import { CombatDefaultsSchema } from "./combatDefaults.js";
import { InjurySchema } from "./injury.js";
import { ResourceSchema } from "./resource.js";
import { StatSchema } from "./stat.js";
import { TraitSchema } from "./trait.js";

export const ContentBundleSchema = z.object({
  traits: z.array(TraitSchema),
  injuries: z.array(InjurySchema),
  archetypes: z.array(ArchetypeSchema),
  actions: z.array(ActionSchema),
  resources: z.array(ResourceSchema),
  stats: z.array(StatSchema),
  bodySlots: z.array(BodySlotSchema),
  combatDefaults: CombatDefaultsSchema,
});

export type ContentBundleShape = z.infer<typeof ContentBundleSchema>;
