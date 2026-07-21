import { ContentBundleSchema } from "@tdc/schemas";
import { describe, expect, it } from "vitest";
import { actions } from "./data/actions.js";
import { archetypes } from "./data/archetypes.js";
import { bodySlots } from "./data/bodySlots.js";
import { combatDefaults } from "./data/combatDefaults.js";
import { injuries } from "./data/injuries.js";
import { resources } from "./data/resources.js";
import { stats } from "./data/stats.js";
import { traits } from "./data/traits.js";
import { ContentLinkError, lintContentBundle } from "./linker.js";

function bundleWith(overrides: Partial<Parameters<typeof ContentBundleSchema.parse>[0]>) {
  return ContentBundleSchema.parse({
    traits,
    injuries,
    archetypes,
    actions,
    resources,
    stats,
    bodySlots,
    combatDefaults,
    ...overrides,
  });
}

function must<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error("expected fixture value to be defined");
  }
  return value;
}

const firstInjury = must(injuries[0]);
const firstTrait = must(traits[0]);

describe("lintContentBundle", () => {
  it("accepts the valid golden fixture bundle", () => {
    expect(() => lintContentBundle(bundleWith({}))).not.toThrow();
  });

  it("rejects an injury referencing an unknown bodySlot", () => {
    const bundle = bundleWith({
      injuries: [{ ...firstInjury, id: "bad-injury", bodySlot: "nonexistentSlot" }],
    });
    expect(() => lintContentBundle(bundle)).toThrow(ContentLinkError);
  });

  it("rejects a trait referencing an unknown category", () => {
    const bundle = bundleWith({
      traits: [{ ...firstTrait, id: "bad-trait", category: "NotARealCategory" }],
    });
    expect(() => lintContentBundle(bundle)).toThrow(ContentLinkError);
  });

  it("rejects a trait granting an unknown action", () => {
    const bundle = bundleWith({
      traits: [{ ...firstTrait, id: "bad-trait-action", grantedActions: ["madeUpAction"] }],
    });
    expect(() => lintContentBundle(bundle)).toThrow(ContentLinkError);
  });

  it("error identifies both the source entity and the unresolved reference", () => {
    const bundle = bundleWith({
      injuries: [{ ...firstInjury, id: "bad-injury", bodySlot: "nonexistentSlot" }],
    });
    try {
      lintContentBundle(bundle);
      throw new Error("expected lintContentBundle to throw");
    } catch (error) {
      expect(error).toBeInstanceOf(ContentLinkError);
      const linkError = error as ContentLinkError;
      expect(linkError.sourceEntityId).toBe("bad-injury");
      expect(linkError.unresolvedReference).toBe("nonexistentSlot");
    }
  });
});
