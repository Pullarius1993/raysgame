import { z } from "zod";

export const StatSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  defaultValue: z.number().int(),
});

export type StatDef = z.infer<typeof StatSchema>;
