import type { TileCoord } from "./ids.js";

export type TileTerrain = "Floor" | "Wall";

export type TileFeature =
  | { readonly kind: "None" }
  | { readonly kind: "Cover"; readonly destructible: boolean }
  | { readonly kind: "Flammable" }
  | { readonly kind: "Fire" }
  | { readonly kind: "CollapsingFloor" }
  | { readonly kind: "Hazard" };

export type Tile = {
  readonly coord: TileCoord;
  readonly terrain: TileTerrain;
  readonly feature: TileFeature;
};

export type TacticalMap = {
  readonly width: number;
  readonly height: number;
  /** Row-major order: index = y * width + x. Always fully specified, one entry per coordinate. */
  readonly tiles: readonly Tile[];
};
