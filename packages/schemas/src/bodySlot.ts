import { z } from "zod";

export const BodySlotSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  equipmentSlot: z.boolean().default(false),
});

export type BodySlotDef = z.infer<typeof BodySlotSchema>;
