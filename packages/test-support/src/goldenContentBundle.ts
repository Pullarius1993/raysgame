import { loadGoldenContentBundle } from "@tdc/content";
import type { ContentBundle } from "@tdc/simulation";

/** The M1 golden fixture bundle, structurally satisfying @tdc/simulation's ContentBundle contract. */
export function goldenContentBundle(): ContentBundle {
  return loadGoldenContentBundle();
}
