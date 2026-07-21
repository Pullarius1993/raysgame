/**
 * fnv1a32 and splitmix32 are only used to turn arbitrary seed/stream-name strings
 * into well-mixed xoshiro128** state words. They are not part of the canonical
 * gameplay RNG stream itself.
 */

export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function splitmix32Next(state: number): { value: number; state: number } {
  let z = (state + 0x9e3779b9) >>> 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  z = (z ^ (z >>> 16)) >>> 0;
  return { value: z, state: (state + 0x9e3779b9) >>> 0 };
}

export function fourWordsFromSeedMaterial(seedMaterial: number): [number, number, number, number] {
  let state = seedMaterial >>> 0;
  const words: number[] = [];
  for (let i = 0; i < 4; i++) {
    const next = splitmix32Next(state);
    words.push(next.value);
    state = next.state;
  }
  if (words[0] === 0 && words[1] === 0 && words[2] === 0 && words[3] === 0) {
    words[0] = 0x9e3779b9;
  }
  return words as [number, number, number, number];
}
