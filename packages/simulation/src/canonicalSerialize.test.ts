import { describe, expect, it } from "vitest";
import { canonicalStringify } from "./canonicalSerialize.js";

describe("canonicalStringify", () => {
  it("produces identical output regardless of key insertion order", () => {
    const a = { z: 1, a: 2, m: { two: 2, one: 1 } };
    const b = { a: 2, z: 1, m: { one: 1, two: 2 } };
    expect(canonicalStringify(a)).toBe(canonicalStringify(b));
  });

  it("preserves array element order", () => {
    const ordered = canonicalStringify({ list: [3, 1, 2] });
    expect(ordered).toBe('{"list":[3,1,2]}');
  });

  it("sorts keys recursively inside arrays of objects", () => {
    const value = [
      { b: 1, a: 1 },
      { d: 1, c: 1 },
    ];
    expect(canonicalStringify(value)).toBe('[{"a":1,"b":1},{"c":1,"d":1}]');
  });
});
