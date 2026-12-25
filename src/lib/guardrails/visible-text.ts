// Guardrail 1: white text never reaches the model.
// Known limits: tiny, see-through, off-page or covered text is not caught.
import type { TextPiece } from "../extract/reader.ts";

// Red, green and blue all this high or higher looks white on a white page.
const NEAR_WHITE = 0xf0;

export function isVisible(piece: TextPiece): boolean {
  const parts = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(piece.color);
  // A colour that cannot be judged is treated as hidden.
  if (!parts) return false;
  return parts.slice(1).some((part) => parseInt(part, 16) < NEAR_WHITE);
}
