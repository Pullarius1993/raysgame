import { describe, expect, it } from "vitest";
import type { TacticalMap, Tile } from "../types/tile.js";
import { hasLineOfSight } from "./lineOfSight.js";

function buildOpenMap(width: number, height: number): TacticalMap {
  const tiles: Tile[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      tiles.push({ coord: { x, y }, terrain: "Floor", feature: { kind: "None" } });
    }
  }
  return { width, height, tiles };
}

function withFeatureAt(
  map: TacticalMap,
  x: number,
  y: number,
  feature: Tile["feature"],
): TacticalMap {
  const index = y * map.width + x;
  const tiles = map.tiles.slice();
  tiles[index] = { ...(tiles[index] as Tile), feature };
  return { ...map, tiles };
}

describe("hasLineOfSight", () => {
  it("is clear across open ground", () => {
    const map = buildOpenMap(5, 5);
    expect(hasLineOfSight(map, { x: 0, y: 0 }, { x: 4, y: 4 })).toBe(true);
  });

  it("is blocked by Cover directly between source and target", () => {
    const map = withFeatureAt(buildOpenMap(5, 1), 2, 0, { kind: "Cover", destructible: true });
    expect(hasLineOfSight(map, { x: 0, y: 0 }, { x: 4, y: 0 })).toBe(false);
  });

  it("is blocked by a Wall directly between source and target", () => {
    const map = buildOpenMap(5, 1);
    const tiles = map.tiles.slice();
    tiles[2] = { ...(tiles[2] as Tile), terrain: "Wall" };
    const walled = { ...map, tiles };
    expect(hasLineOfSight(walled, { x: 0, y: 0 }, { x: 4, y: 0 })).toBe(false);
  });

  it("adjacent tiles always have line of sight", () => {
    const map = buildOpenMap(3, 3);
    expect(hasLineOfSight(map, { x: 1, y: 1 }, { x: 1, y: 2 })).toBe(true);
  });
});
