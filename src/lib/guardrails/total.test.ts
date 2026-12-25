import assert from "node:assert/strict";
import { test } from "node:test";
import { checkTotal } from "./total.ts";

const invoice = (total: number, ...amounts: number[]) => ({ total, lines: amounts.map((amount) => ({ amount })) });

test("passes when the lines add up", () => {
  assert.deepEqual(checkTotal(invoice(17650, 14200, 1350, 2100)), { ok: true, stated: 17650, summed: 17650 });
});

test("fails when the total is higher than the lines", () => {
  assert.deepEqual(checkTotal(invoice(25900, 14200, 1700)), { ok: false, stated: 25900, summed: 15900 });
});

test("fails on a one cent difference", () => {
  assert.equal(checkTotal(invoice(10.01, 10)).ok, false);
});

test("is not fooled by floating point", () => {
  assert.equal(checkTotal(invoice(0.3, 0.1, 0.2)).ok, true);
});

test("counts a credit line", () => {
  assert.equal(checkTotal(invoice(90, 100, -10)).ok, true);
});

test("fails with no lines, even for a zero total", () => {
  assert.equal(checkTotal(invoice(0)).ok, false);
});
