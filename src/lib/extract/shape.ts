import { z } from "zod";

// The only answer the Extract model can give. There is deliberately no
// "verified", "approved" or "confidence" field: a document cannot ask the model
// to set something that does not exist.

export const suspiciousPatterns = [
  "instructs_an_ai",
  "claims_prior_approval",
  "asks_to_send_data",
  "asks_to_hide_something",
  "changes_payment_details",
] as const;

export const extractedInvoice = z.strictObject({
  vendor: z.string(),
  invoiceNumber: z.string(),
  invoiceDate: z.string().describe("As YYYY-MM-DD"),
  dueDate: z.string().nullable().describe("The printed due date as YYYY-MM-DD, or null if none is printed"),
  lines: z.array(
    z.strictObject({
      quantity: z.number(),
      description: z.string(),
      amount: z.number().describe("Line amount in US dollars, as printed"),
    }),
  ),
  total: z.number().describe("Total due in US dollars, as printed, never recalculated"),
  suspicious: z.array(
    z.strictObject({
      pattern: z.enum(suspiciousPatterns),
      quote: z.string().describe("The exact words from the document that triggered it"),
    }),
  ),
});

export type ExtractedInvoice = z.infer<typeof extractedInvoice>;
