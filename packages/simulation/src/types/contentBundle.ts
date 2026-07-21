import type {
  ActionDef,
  ArchetypeDef,
  BodySlotDef,
  CombatDefaults,
  InjuryDef,
  ResourceDef,
  StatDef,
  TraitDef,
} from "@tdc/schemas";

export type ContentBundle = {
  readonly traits: readonly TraitDef[];
  readonly injuries: readonly InjuryDef[];
  readonly archetypes: readonly ArchetypeDef[];
  readonly actions: readonly ActionDef[];
  readonly resources: readonly ResourceDef[];
  readonly stats: readonly StatDef[];
  readonly bodySlots: readonly BodySlotDef[];
  readonly combatDefaults: CombatDefaults;
};
