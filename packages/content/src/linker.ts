import type { ContentBundleShape } from "@tdc/schemas";
import { traitCategories } from "./data/categories.js";

export class ContentLinkError extends Error {
  constructor(
    public readonly sourceEntityId: string,
    public readonly unresolvedReference: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentLinkError";
  }
}

function fail(sourceEntityId: string, kind: string, unresolvedReference: string): never {
  throw new ContentLinkError(
    sourceEntityId,
    unresolvedReference,
    `${sourceEntityId}: unresolved ${kind} reference "${unresolvedReference}"`,
  );
}

/**
 * Second validation pass after Zod shape-validation. Fails loudly on any
 * unresolved cross-reference so bad content can never silently reach the
 * simulation package. Per CLAUDE.md this is mandatory before gameplay code runs.
 */
export function lintContentBundle(bundle: ContentBundleShape): void {
  const bodySlotIds = new Set(bundle.bodySlots.map((slot) => slot.id));
  const statIds = new Set(bundle.stats.map((stat) => stat.id));
  const actionIds = new Set(bundle.actions.map((action) => action.id));
  const resourceIds = new Set(bundle.resources.map((resource) => resource.id));

  for (const trait of bundle.traits) {
    if (!traitCategories.includes(trait.category)) {
      fail(trait.id, "category", trait.category);
    }
    for (const actionId of trait.grantedActions) {
      if (!actionIds.has(actionId)) fail(trait.id, "grantedActions", actionId);
    }
    for (const rule of trait.resourceRules) {
      if (!resourceIds.has(rule.resourceId)) fail(trait.id, "resourceId", rule.resourceId);
    }
  }

  for (const injury of bundle.injuries) {
    if (!bodySlotIds.has(injury.bodySlot)) fail(injury.id, "bodySlot", injury.bodySlot);
    for (const modifier of injury.statModifiers) {
      if (!statIds.has(modifier.stat)) fail(injury.id, "stat", modifier.stat);
    }
    for (const slotId of injury.disabledEquipmentSlots) {
      if (!bodySlotIds.has(slotId)) fail(injury.id, "bodySlot", slotId);
    }
    for (const actionId of injury.disabledActions) {
      if (!actionIds.has(actionId)) fail(injury.id, "disabledActions", actionId);
    }
  }

  for (const archetype of bundle.archetypes) {
    for (const statBlock of archetype.baseStats) {
      if (!statIds.has(statBlock.stat)) fail(archetype.id, "stat", statBlock.stat);
    }
    for (const actionId of archetype.startingActions) {
      if (!actionIds.has(actionId)) fail(archetype.id, "grantedActions", actionId);
    }
  }

  for (const action of bundle.actions) {
    for (const cost of action.resourceCosts) {
      if (!resourceIds.has(cost.resourceId)) fail(action.id, "resourceId", cost.resourceId);
    }
  }
}
