import type { ArchetypeDef } from "@tdc/schemas";

export const archetypes: readonly ArchetypeDef[] = [
  {
    id: "vanguard",
    name: "Vanguard",
    baseStats: [
      { stat: "power", value: 8 },
      { stat: "defense", value: 6 },
      { stat: "speed", value: 4 },
      { stat: "resolve", value: 5 },
      { stat: "perception", value: 3 },
    ],
    startingActions: ["move", "basicMeleeAttack", "guardStance"],
    traitPoolTags: ["Combat", "Physical"],
    presentation: { description: "Front-line melee fighter built to absorb and return damage." },
  },
  {
    id: "marksman",
    name: "Marksman",
    baseStats: [
      { stat: "power", value: 4 },
      { stat: "defense", value: 3 },
      { stat: "speed", value: 5 },
      { stat: "resolve", value: 4 },
      { stat: "perception", value: 8 },
    ],
    startingActions: ["move", "basicRangedAttack"],
    traitPoolTags: ["Combat", "Utility"],
    presentation: { description: "Ranged specialist that punishes exposed targets." },
  },
  {
    id: "warden",
    name: "Warden",
    baseStats: [
      { stat: "power", value: 6 },
      { stat: "defense", value: 8 },
      { stat: "speed", value: 3 },
      { stat: "resolve", value: 6 },
      { stat: "perception", value: 4 },
    ],
    startingActions: ["move", "basicMeleeAttack", "guardStance"],
    traitPoolTags: ["Combat", "Leadership"],
    presentation: { description: "Defensive anchor that protects allies and holds ground." },
  },
  {
    id: "medic",
    name: "Medic",
    baseStats: [
      { stat: "power", value: 3 },
      { stat: "defense", value: 4 },
      { stat: "speed", value: 4 },
      { stat: "resolve", value: 7 },
      { stat: "perception", value: 6 },
    ],
    startingActions: ["move", "basicInteract", "fieldMedicine"],
    traitPoolTags: ["Utility", "Social"],
    presentation: { description: "Support archetype that stabilizes and treats the party." },
  },
  {
    id: "battlemage",
    name: "Battlemage",
    baseStats: [
      { stat: "power", value: 5 },
      { stat: "defense", value: 3 },
      { stat: "speed", value: 4 },
      { stat: "resolve", value: 5 },
      { stat: "perception", value: 6 },
    ],
    startingActions: ["move", "emberBolt", "frostShard", "stoneBreaker", "earthquakeStomp"],
    traitPoolTags: ["Combat", "Utility"],
    presentation: {
      description:
        "Elemental caster whose spells interact with fire, cover, and unstable ground differently depending on terrain.",
    },
  },
  {
    id: "marauder",
    name: "Marauder",
    baseStats: [
      { stat: "power", value: 4 },
      { stat: "defense", value: 3 },
      { stat: "speed", value: 3 },
      { stat: "resolve", value: 3 },
      { stat: "perception", value: 4 },
    ],
    startingActions: ["move", "basicMeleeAttack"],
    traitPoolTags: ["Combat"],
    presentation: {
      description: "Simple hostile enemy archetype for the Milestone 1 Enemy Phase AI.",
    },
  },
];
