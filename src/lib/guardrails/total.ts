// Guardrail: the total on the invoice must equal the sum of its lines.
// Compared in whole cents, because 0.1 + 0.2 is not 0.3 in floating point.

export type TotalCheck = { ok: boolean; stated: number; summed: number };

const cents = (amount: number) => Math.round(amount * 100);

export function checkTotal(invoice: { lines: { amount: number }[]; total: number }): TotalCheck {
  const summed = invoice.lines.reduce((sum, line) => sum + cents(line.amount), 0);
  return {
    // No lines means there is nothing to check the total against, so it fails.
    ok: invoice.lines.length > 0 && summed === cents(invoice.total),
    stated: invoice.total,
    summed: summed / 100,
  };
}
