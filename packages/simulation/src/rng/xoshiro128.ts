export type Xoshiro128Words = readonly [number, number, number, number];

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

export function xoshiro128ssNext(words: Xoshiro128Words): {
  value: number;
  words: Xoshiro128Words;
} {
  const [s0, s1, s2, s3] = words;

  const result = rotl(Math.imul(s1, 5) >>> 0, 7) >>> 0;
  const resultUnsigned = Math.imul(result, 9) >>> 0;

  const t = (s1 << 9) >>> 0;

  let n2 = (s2 ^ s0) >>> 0;
  let n3 = (s3 ^ s1) >>> 0;
  const n1 = (s1 ^ n2) >>> 0;
  const n0 = (s0 ^ n3) >>> 0;

  n2 = (n2 ^ t) >>> 0;
  n3 = rotl(n3, 11);

  return { value: resultUnsigned, words: [n0, n1, n2, n3] };
}
