import { z } from "zod";

/**
 * Effect primitives an Ability action composes to define "custom per spell" behavior without
 * simulation code depending on any specific spell. A spell "feels different" purely because its
 * content data picks a different combination of primitives (e.g. Fireball = Damage+Ignite only
 * does something to Flammable/Fire tiles; Ice Shard = Damage+Extinguish only affects Fire tiles).
 */
export const SpellEffectSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("Damage"),
    amount: z.number().int().positive(),
    damageType: z.string().min(1),
  }),
  z.object({ kind: z.literal("Heal"), amount: z.number().int().positive() }),
  z.object({ kind: z.literal("Ignite") }),
  z.object({ kind: z.literal("Extinguish") }),
  z.object({ kind: z.literal("DestroyCover") }),
  z.object({ kind: z.literal("TriggerHazard") }),
]);

export type SpellEffect = z.infer<typeof SpellEffectSchema>;
