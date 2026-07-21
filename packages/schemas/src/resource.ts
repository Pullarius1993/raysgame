import { z } from "zod";

export const ResourceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  startingValue: z.number().int(),
  minValue: z.number().int(),
  maxValue: z.number().int(),
});

export type ResourceDef = z.infer<typeof ResourceSchema>;
