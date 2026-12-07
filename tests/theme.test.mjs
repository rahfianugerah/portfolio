// Tests for studioPalette in theme.ts: pure black and white, and no status colours.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { studioPalette } from "../src/sanity/theme.ts";

describe("studioPalette", () => {
  const colours = Object.entries(studioPalette).filter(([key]) => key !== "--font-family-base");

  it("sets colours", () => {
    assert.ok(colours.length > 0);
  });

  for (const [key, value] of colours) {
    it(`sets ${key} to black or white`, () => {
      assert.ok(value === "#000" || value === "#fff", `${key} is ${value}`);
    });
  }

  it("sets no danger, warning, or success colour", () => {
    const status = Object.keys(studioPalette).filter((key) => /danger|warning|success/i.test(key));
    assert.deepEqual(status, []);
  });
});
