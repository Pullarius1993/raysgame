import type { Tile } from "../types/tile.js";

export type TerrainEffectOutcome =
  | { readonly applied: true; readonly updatedTile: Tile }
  | { readonly applied: false };

/** Same four primitives back both HeroUseAbility's spell effects and HeroInteract's direct interactions. */

export function igniteTile(tile: Tile): TerrainEffectOutcome {
  if (tile.feature.kind !== "Flammable") return { applied: false };
  return { applied: true, updatedTile: { ...tile, feature: { kind: "Fire" } } };
}

export function extinguishTile(tile: Tile): TerrainEffectOutcome {
  if (tile.feature.kind !== "Fire") return { applied: false };
  return { applied: true, updatedTile: { ...tile, feature: { kind: "None" } } };
}

export function destroyCoverTile(tile: Tile): TerrainEffectOutcome {
  if (tile.feature.kind !== "Cover" || !tile.feature.destructible) return { applied: false };
  return { applied: true, updatedTile: { ...tile, feature: { kind: "None" } } };
}

export function triggerHazardTile(tile: Tile): TerrainEffectOutcome {
  if (tile.feature.kind !== "CollapsingFloor") return { applied: false };
  return { applied: true, updatedTile: { ...tile, feature: { kind: "Hazard" } } };
}
