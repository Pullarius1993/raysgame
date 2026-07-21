import { ContentBundleSchema, type ContentBundleShape } from "@tdc/schemas";
import { actions } from "./data/actions.js";
import { archetypes } from "./data/archetypes.js";
import { bodySlots } from "./data/bodySlots.js";
import { combatDefaults } from "./data/combatDefaults.js";
import { injuries } from "./data/injuries.js";
import { resources } from "./data/resources.js";
import { stats } from "./data/stats.js";
import { traits } from "./data/traits.js";
import { lintContentBundle } from "./linker.js";

/** Shape-validates then referentially links the Milestone 1 golden fixture content. Throws on any failure. */
export function loadGoldenContentBundle(): ContentBundleShape {
  const shapeValidated = ContentBundleSchema.parse({
    traits,
    injuries,
    archetypes,
    actions,
    resources,
    stats,
    bodySlots,
    combatDefaults,
  });

  lintContentBundle(shapeValidated);

  return shapeValidated;
}
