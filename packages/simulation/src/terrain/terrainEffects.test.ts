import { describe, expect, it } from "vitest";
import type { Tile } from "../types/tile.js";
import {
  destroyCoverTile,
  extinguishTile,
  igniteTile,
  triggerHazardTile,
} from "./terrainEffects.js";

function tileWith(feature: Tile["feature"]): Tile {
  return { coord: { x: 0, y: 0 }, terrain: "Floor", feature };
}

describe("terrain effect primitives", () => {
  it("igniteTile only applies to Flammable tiles", () => {
    const applied = igniteTile(tileWith({ kind: "Flammable" }));
    expect(applied.applied).toBe(true);
    if (applied.applied) expect(applied.updatedTile.feature.kind).toBe("Fire");

    expect(igniteTile(tileWith({ kind: "None" })).applied).toBe(false);
    expect(igniteTile(tileWith({ kind: "Fire" })).applied).toBe(false);
  });

  it("extinguishTile only applies to Fire tiles", () => {
    const applied = extinguishTile(tileWith({ kind: "Fire" }));
    expect(applied.applied).toBe(true);
    if (applied.applied) expect(applied.updatedTile.feature.kind).toBe("None");

    expect(extinguishTile(tileWith({ kind: "Flammable" })).applied).toBe(false);
    expect(extinguishTile(tileWith({ kind: "None" })).applied).toBe(false);
  });

  it("destroyCoverTile only applies to destructible Cover tiles", () => {
    const applied = destroyCoverTile(tileWith({ kind: "Cover", destructible: true }));
    expect(applied.applied).toBe(true);
    if (applied.applied) expect(applied.updatedTile.feature.kind).toBe("None");

    expect(destroyCoverTile(tileWith({ kind: "Cover", destructible: false })).applied).toBe(false);
    expect(destroyCoverTile(tileWith({ kind: "None" })).applied).toBe(false);
  });

  it("triggerHazardTile only applies to CollapsingFloor tiles", () => {
    const applied = triggerHazardTile(tileWith({ kind: "CollapsingFloor" }));
    expect(applied.applied).toBe(true);
    if (applied.applied) expect(applied.updatedTile.feature.kind).toBe("Hazard");

    expect(triggerHazardTile(tileWith({ kind: "None" })).applied).toBe(false);
  });
});
