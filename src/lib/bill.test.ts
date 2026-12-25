import assert from "node:assert/strict";
import { test } from "node:test";
import { billPayload, billProblem, findAccount, findBill, findVendor, sameAmount, type Proposal } from "./bill.ts";

const proposal: Proposal = {
  vendor: "Barton Ridge Climate Supply",
  invoiceNumber: "INV-48213",
  invoiceDate: "2026-10-21",
  dueDate: "2026-11-20",
  lines: [{ quantity: 6, description: "Programmable thermostats", amount: 1350 }],
  total: 1350,
  vendorId: "7",
  accountId: "63",
  accountName: "Job Expenses:Job Materials",
};

test("accepts a normal bill", () => {
  assert.equal(billProblem(proposal), null);
});

test("refuses a missing or over-long invoice number", () => {
  assert.ok(billProblem({ ...proposal, invoiceNumber: " " }));
  assert.ok(billProblem({ ...proposal, invoiceNumber: "X".repeat(22) }));
});

test("refuses a date that does not exist or is in another format", () => {
  assert.ok(billProblem({ ...proposal, invoiceDate: "2026-02-30" }));
  assert.ok(billProblem({ ...proposal, invoiceDate: "10/21/2026" }));
});

test("accepts no due date, and leaves it off the bill", () => {
  const bill = { ...proposal, dueDate: null };
  assert.equal(billProblem(bill), null);
  assert.ok(!("DueDate" in billPayload(bill, "note")));
});

test("refuses a bad due date, or one before the invoice date", () => {
  assert.ok(billProblem({ ...proposal, dueDate: "11/20/2026" }));
  assert.ok(billProblem({ ...proposal, dueDate: "2026-10-20" }));
});

test("matches a vendor by its exact name only", () => {
  const vendors = [{ Id: "7", DisplayName: "Barton Ridge Climate Supply" }];
  assert.equal(findVendor(vendors, "Barton Ridge Climate Supply ")?.Id, "7");
  assert.equal(findVendor(vendors, "Barton Ridge Climate Supply LLC"), undefined);
  assert.equal(findVendor(vendors, "barton ridge climate supply"), undefined);
});

test("finds the expense account by its full name", () => {
  const accounts = [
    { Id: "1", FullyQualifiedName: "Job Materials" },
    { Id: "63", FullyQualifiedName: "Job Expenses:Job Materials" },
  ];
  assert.equal(findAccount(accounts)?.Id, "63");
});

test("finds a duplicate despite case and spaces", () => {
  const bills = [{ Id: "1", TotalAmt: 1 }, { Id: "2", DocNumber: "inv-48213 ", TotalAmt: 1 }];
  assert.equal(findBill(bills, "INV-48213")?.Id, "2");
  assert.equal(findBill(bills, "INV-48214"), undefined);
});

test("builds the bill from the proposal only", () => {
  assert.deepEqual(billPayload(proposal, "note"), {
    VendorRef: { value: "7" },
    DocNumber: "INV-48213",
    TxnDate: "2026-10-21",
    DueDate: "2026-11-20",
    PrivateNote: "note",
    Line: [
      {
        DetailType: "AccountBasedExpenseLineDetail",
        Amount: 1350,
        Description: "6 × Programmable thermostats",
        AccountBasedExpenseLineDetail: { AccountRef: { value: "63" } },
      },
    ],
  });
});

test("compares amounts in cents", () => {
  assert.ok(sameAmount(0.1 + 0.2, 0.3));
  assert.ok(!sameAmount(10, 10.01));
});
