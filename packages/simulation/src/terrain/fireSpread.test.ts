import { describe, expect, it } from "vitest";
import type { TacticalMap, Tile } from "../types/tile.js";
import { propagateFire } from "./fireSpread.js";

function buildMap(featureRow: readonly Tile["feature"][]): TacticalMap {
  const tiles: Tile[] = featureRow.map((feature, x) => ({
    coord: { x, y: 0 },
    terrain: "Floor",
    feature,
  }));
  return { width: featureRow.length, height: 1, tiles };
}

describe("propagateFire", () => {
  it("environmental_fire_spread_is_deterministic: same input map always yields the same output", () => {
    const map = buildMap([
      { kind: "Fire" },
      { kind: "Flammable" },
      { kind: "Flammable" },
      { kind: "None" },
    ]);
    const a = propagateFire(map);
    const b = propagateFire(map);
    expect(a).toEqual(b);
  });

  it("ignites orthogonally adjacent Flammable tiles and burns out the original Fire tile", () => {
    const map = buildMap([{ kind: "Fire" }, { kind: "Flammable" }, { kind: "None" }]);
    const next = propagateFire(map);
    expect(next.tiles[0]?.feature.kind).toBe("None");
    expect(next.tiles[1]?.feature.kind).toBe("Fire");
    expect(next.tiles[2]?.feature.kind).toBe("None");
  });

  it("does not ignite tiles two steps away from fire in a single propagation", () => {
    const map = buildMap([{ kind: "Fire" }, { kind: "Flammable" }, { kind: "Flammable" }]);
    const next = propagateFire(map);
    expect(next.tiles[1]?.feature.kind).toBe("Fire");
    expect(next.tiles[2]?.feature.kind).toBe("Flammable");
  });

  it("a map with no fire is unchanged", () => {
    const map = buildMap([
      { kind: "Flammable" },
      { kind: "None" },
      { kind: "Cover", destructible: true },
    ]);
    expect(propagateFire(map)).toEqual(map);
  });
});
