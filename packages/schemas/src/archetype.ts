import { z } from "zod";

export const ArchetypeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  baseStats: z.array(
    z.object({
      stat: z.string().min(1),
      value: z.number().int(),
    }),
  ),
  startingActions: z.array(z.string()).default([]),
  traitPoolTags: z.array(z.string()).default([]),
  presentation: z.object({
    description: z.string(),
  }),
});

export type ArchetypeDef = z.infer<typeof ArchetypeSchema>;
