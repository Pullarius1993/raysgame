import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createRngFromSeed } from "../rng/index.js";
import { generateTacticalMap } from "./generateTacticalMap.js";
import { floorGraphIsConnected, isPassable } from "./tileGrid.js";

const config = {
  width: 12,
  height: 12,
  wallDensityBasisPoints: 1800,
  coverObjectCount: 4,
  collapsingFloorTileCount: 1,
  flammablePatchSize: 5,
} as const;

describe("generateTacticalMap", () => {
  it("same rng state produces an identical tile grid", () => {
    const rngA = createRngFromSeed("map-gen-fixed");
    const rngB = createRngFromSeed("map-gen-fixed");
    const resultA = generateTacticalMap(rngA, config);
    const resultB = generateTacticalMap(rngB, config);
    expect(resultA.map).toEqual(resultB.map);
  });

  it("different rng states produce different tile grids", () => {
    const resultA = generateTacticalMap(createRngFromSeed("map-gen-one"), config);
    const resultB = generateTacticalMap(createRngFromSeed("map-gen-two"), config);
    expect(resultA.map).not.toEqual(resultB.map);
  });

  it("produces exactly width * height tiles with the perimeter as walls", () => {
    const { map } = generateTacticalMap(createRngFromSeed("perimeter-check"), config);
    expect(map.tiles).toHaveLength(config.width * config.height);
    for (const tile of map.tiles) {
      const isBorder =
        tile.coord.x === 0 ||
        tile.coord.y === 0 ||
        tile.coord.x === config.width - 1 ||
        tile.coord.y === config.height - 1;
      if (isBorder) {
        expect(tile.terrain).toBe("Wall");
      }
    }
  });

  it("places the configured number of cover objects and collapsing-floor tiles", () => {
    const { map } = generateTacticalMap(createRngFromSeed("feature-count-check"), config);
    const coverCount = map.tiles.filter((tile) => tile.feature.kind === "Cover").length;
    const collapsingCount = map.tiles.filter(
      (tile) => tile.feature.kind === "CollapsingFloor",
    ).length;
    const flammableCount = map.tiles.filter((tile) => tile.feature.kind === "Flammable").length;

    expect(coverCount).toBeLessThanOrEqual(config.coverObjectCount);
    expect(coverCount).toBeGreaterThan(0);
    expect(collapsingCount).toBeLessThanOrEqual(config.collapsingFloorTileCount);
    expect(flammableCount).toBeGreaterThan(0);
    expect(flammableCount).toBeLessThanOrEqual(config.flammablePatchSize);
  });

  it("the resulting map is always fully connected (property)", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 40 }), (seed) => {
        const { map } = generateTacticalMap(createRngFromSeed(seed), config);
        return floorGraphIsConnected(map.tiles, map.width, map.height);
      }),
      { numRuns: 100 },
    );
  });

  it("every passable tile is reachable from every other passable tile (sanity spot-check)", () => {
    const { map } = generateTacticalMap(createRngFromSeed("connectivity-spot-check"), config);
    const passableCount = map.tiles.filter(isPassable).length;
    expect(passableCount).toBeGreaterThan(0);
    expect(floorGraphIsConnected(map.tiles, map.width, map.height)).toBe(true);
  });
});
