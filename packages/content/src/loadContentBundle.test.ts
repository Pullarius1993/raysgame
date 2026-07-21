import { describe, expect, it } from "vitest";
import { loadGoldenContentBundle } from "./loadContentBundle.js";

describe("loadGoldenContentBundle", () => {
  it("shape-validates and links without throwing", () => {
    const bundle = loadGoldenContentBundle();
    expect(bundle.injuries.length).toBeGreaterThanOrEqual(5);
    expect(bundle.traits.length).toBeGreaterThan(0);
    expect(bundle.archetypes.length).toBe(6);
    expect(bundle.combatDefaults.grid).toBe("Square");
  });
});
