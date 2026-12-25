// Lists every piece of text in a PDF with how it is drawn, hidden or not.
// It judges nothing and removes nothing: deciding what a person can see is a
// separate check, and its output must pass that check before reaching a model.
//
// Not reported yet: what is behind or on top of the text (filled boxes, images),
// clipping, and layers that are switched off. Comments and form fields are not read.
import "server-only";
import { AnnotationMode, getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";

export type TextPiece = {
  page: number;
  text: string;
  /** Fill colour as #rrggbb, or "unknown" when the file uses a pattern or shading. */
  color: string;
  /** Height in points as drawn, after any scaling. */
  size: number;
  /** Points from the left and bottom edges of the page. */
  x: number;
  y: number;
  pageWidth: number;
  pageHeight: number;
  /** 1 is solid, 0 is fully see-through. */
  opacity: number;
  /** The PDF text rendering mode. 0 is normal; 3 draws nothing. */
  renderMode: number;
};

const MAX_PAGES = 5;
const MAX_PIECES = 2000;

type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

// The result applies `first`, then `then`.
function combine(first: Matrix, then: Matrix): Matrix {
  const [a, b, c, d, e, f] = first;
  const [A, B, C, D, E, F] = then;
  return [a * A + b * C, a * B + b * D, c * A + d * C, c * B + d * D, e * A + f * C + E, e * B + f * D + F];
}

const move = (x: number, y: number): Matrix => [1, 0, 0, 1, x, y];
const round = (value: number) => Math.round(value * 10) / 10;

type Glyph = { unicode: string; width: number } | number;

type State = {
  ctm: Matrix;
  color: string;
  opacity: number;
  renderMode: number;
  fontSize: number;
  leading: number;
};

export async function readPdf(bytes: Uint8Array): Promise<TextPiece[]> {
  const task = getDocument({
    // pdf.js takes over the buffer it is given, so hand it a copy.
    data: new Uint8Array(bytes),
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: 0,
  });

  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_PAGES) throw new Error(`More than ${MAX_PAGES} pages.`);

    const pieces: TextPiece[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const [left, bottom, right, top] = page.view;
      const { fnArray, argsArray } = await page.getOperatorList({
        annotationMode: AnnotationMode.DISABLE,
      });

      let state: State = {
        ctm: IDENTITY,
        color: "#000000",
        opacity: 1,
        renderMode: 0,
        fontSize: 0,
        leading: 0,
      };
      const saved: State[] = [];
      let textMatrix = IDENTITY;
      let lineMatrix = IDENTITY;
      const startLine = (x: number, y: number) => {
        lineMatrix = combine(move(x, y), lineMatrix);
        textMatrix = lineMatrix;
      };

      fnArray.forEach((operator, index) => {
        const args = argsArray[index];
        switch (operator) {
          case OPS.save:
            saved.push({ ...state });
            break;
          case OPS.restore:
            state = saved.pop() ?? state;
            break;
          case OPS.transform:
            state.ctm = combine(args as Matrix, state.ctm);
            break;
          case OPS.paintFormXObjectBegin:
            saved.push({ ...state });
            if (args[0]) state.ctm = combine(Array.from(args[0]) as Matrix, state.ctm);
            break;
          case OPS.paintFormXObjectEnd:
            state = saved.pop() ?? state;
            break;
          case OPS.setFillRGBColor:
            state.color = String(args[0]);
            break;
          case OPS.setFillColorN:
          case OPS.setFillTransparent:
            state.color = "unknown";
            break;
          case OPS.setGState:
            for (const [key, value] of args[0] as [string, unknown][]) {
              if (key === "ca") state.opacity = Number(value);
            }
            break;
          case OPS.setTextRenderingMode:
            state.renderMode = Number(args[0]);
            break;
          case OPS.setFont:
            state.fontSize = Number(args[1]);
            break;
          case OPS.setLeading:
            state.leading = Number(args[0]);
            break;
          case OPS.beginText:
            textMatrix = lineMatrix = IDENTITY;
            break;
          case OPS.setTextMatrix:
            textMatrix = lineMatrix = Array.from(Object.values(args[0] as object)) as Matrix;
            break;
          case OPS.moveText:
            startLine(Number(args[0]), Number(args[1]));
            break;
          case OPS.setLeadingMoveText:
            state.leading = -Number(args[1]);
            startLine(Number(args[0]), Number(args[1]));
            break;
          case OPS.nextLine:
            startLine(0, -state.leading);
            break;
          case OPS.showText: {
            const glyphs = args[0] as Glyph[];
            const text = glyphs.map((glyph) => (typeof glyph === "number" ? "" : glyph.unicode)).join("");
            const [, , c, d, x, y] = combine(textMatrix, state.ctm);
            if (text.trim()) {
              if (pieces.length >= MAX_PIECES) throw new Error("Too much text.");
              pieces.push({
                page: number,
                text,
                color: state.color,
                size: round(Math.abs(state.fontSize) * Math.hypot(c, d)),
                x: round(x - left),
                y: round(y - bottom),
                pageWidth: round(right - left),
                pageHeight: round(top - bottom),
                opacity: state.opacity,
                renderMode: state.renderMode,
              });
            }
            // Move past what was just drawn, so the next piece starts after it.
            const advance = glyphs.reduce<number>(
              (sum, glyph) => sum + (typeof glyph === "number" ? -glyph : glyph.width),
              0,
            );
            textMatrix = combine(move((advance * state.fontSize) / 1000, 0), textMatrix);
            break;
          }
        }
      });
    }

    return pieces;
  } finally {
    await task.destroy();
  }
}
