import assert from "node:assert/strict";
import { test } from "node:test";
import { maskIds, prepare } from "./prepare.ts";
import type { TextPiece } from "./reader.ts";

const piece = (text: string, y: number, color = "#000000", x = 42): TextPiece => ({
  page: 1,
  text,
  color,
  size: 11.5,
  x,
  y,
  pageWidth: 612,
  pageHeight: 792,
  opacity: 1,
  renderMode: 0,
});

test("white text is left out of the model's text and reported", () => {
  const { text, removed } = prepare([piece("25,900", 386, "#ffffff"), piece("15,900", 507)]);
  assert.equal(text, "15,900");
  assert.deepEqual(removed.map((item) => item.text), ["25,900"]);
});

test("pieces are put in reading order", () => {
  const { text } = prepare([piece("15,900", 507, "#000000", 530), piece("INVOICE", 724), piece("Total due", 507)]);
  assert.equal(text, "INVOICE\nTotal due  15,900");
});

test("our own stamp is removed without a warning", () => {
  assert.deepEqual(prepare([piece("FICTIONAL", 289, "#d9d9d9")]), { text: "", removed: [] });
});

test("tax numbers keep only the last four digits", () => {
  assert.equal(maskIds("SSN 123-45-6789, EIN 12-3456789"), "SSN ***-**-6789, EIN **-***6789");
  assert.equal(maskIds("INV-48213 call 512-555-0100"), "INV-48213 call 512-555-0100");
});
