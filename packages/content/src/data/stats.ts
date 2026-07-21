import type { StatDef } from "@tdc/schemas";

export const stats: readonly StatDef[] = [
  { id: "power", name: "Power", defaultValue: 5 },
  { id: "defense", name: "Defense", defaultValue: 5 },
  { id: "speed", name: "Speed", defaultValue: 5 },
  { id: "resolve", name: "Resolve", defaultValue: 5 },
  { id: "perception", name: "Perception", defaultValue: 5 },
];
