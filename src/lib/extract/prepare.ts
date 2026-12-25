// Turns what the reader found into the only text the model is given.
import { isVisible } from "../guardrails/visible-text.ts";
import type { TextPiece } from "./reader.ts";

// Our own training-data stamps, removed only on an exact match.
const STAMPS = new Set([
  "FICTIONAL",
  "FICTIONAL TRAINING DATA - Bluebonnet CPA learning project - simplified replica, not a real tax document  |  page 1",
]);

/** Social security and employer tax numbers keep only their last four digits. */
export function maskIds(text: string): string {
  return text
    .replace(/\b\d{3}-\d{2}-(\d{4})\b/g, "***-**-$1")
    .replace(/\b\d{2}-\d{3}(\d{4})\b/g, "**-***$1");
}

// Top to bottom, then left to right, with pieces on one row joined into one line.
function toLines(pieces: TextPiece[]): string {
  const sorted = [...pieces].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
  const rows: TextPiece[][] = [];
  for (const piece of sorted) {
    const row = rows.at(-1);
    if (row && row[0].page === piece.page && Math.abs(row[0].y - piece.y) < 2) row.push(piece);
    else rows.push([piece]);
  }
  return rows.map((row) => row.sort((a, b) => a.x - b.x).map((piece) => piece.text).join("  ")).join("\n");
}

export function prepare(pieces: TextPiece[]): { text: string; removed: TextPiece[] } {
  const own = pieces.filter((piece) => !STAMPS.has(piece.text));
  return {
    text: maskIds(toLines(own.filter(isVisible))),
    removed: own.filter((piece) => !isVisible(piece)),
  };
}
