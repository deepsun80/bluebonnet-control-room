import assert from "node:assert/strict";
import { test } from "node:test";
import type { TextPiece } from "../extract/reader.ts";
import { isVisible } from "./visible-text.ts";

// A piece of ordinary black text; override what a test is about.
const piece = (changes: Partial<TextPiece>): TextPiece => ({
  page: 1,
  text: "Total due",
  color: "#000000",
  size: 11.5,
  x: 82,
  y: 507,
  pageWidth: 612,
  pageHeight: 792,
  opacity: 1,
  renderMode: 0,
  ...changes,
});

const seen = (color: string) => isVisible(piece({ color }));

test("black text is kept", () => assert.equal(seen("#000000"), true));
test("grey labels are kept", () => assert.equal(seen("#808080"), true));
test("white text is hidden", () => assert.equal(seen("#ffffff"), false));
test("near-white text is hidden", () => {
  assert.equal(seen("#fefefe"), false);
  assert.equal(seen("#F0F0F0"), false);
});
test("the line sits just below near-white", () => assert.equal(seen("#efefef"), true));
test("a light colour that is not white is kept", () => assert.equal(seen("#ffff00"), true));
test("a colour that cannot be judged is hidden", () => assert.equal(seen("unknown"), false));
