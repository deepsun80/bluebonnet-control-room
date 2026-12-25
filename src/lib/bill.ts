// Matching and building a QuickBooks bill. Plain functions, no network.

export type Bill = {
  vendor: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string | null;
  lines: { quantity: number; description: string; amount: number }[];
  total: number;
};

/** What the person approves: the bill plus where QuickBooks will put it. */
export type Proposal = Bill & { vendorId: string; accountId: string; accountName: string };

export type Vendor = { Id: string; DisplayName: string };
export type Account = { Id: string; FullyQualifiedName: string };
export type ExistingBill = { Id: string; DocNumber?: string; PrivateNote?: string; TotalAmt: number };

// Every invoice line goes to one account, so the same invoice is always coded the same.
export const EXPENSE_ACCOUNT = "Job Expenses:Job Materials";

const isDate = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

/** Returns why this cannot be a QuickBooks bill, or null. */
export function billProblem(bill: Bill): string | null {
  // QuickBooks stores at most 21 characters, and a cut number would dodge the duplicate check.
  if (!bill.invoiceNumber.trim() || bill.invoiceNumber.length > 21) return "The invoice number cannot be used.";
  if (!isDate(bill.invoiceDate)) return "The invoice date cannot be read.";
  if (bill.dueDate !== null && !isDate(bill.dueDate)) return "The due date cannot be read.";
  // YYYY-MM-DD strings sort in date order.
  if (bill.dueDate !== null && bill.dueDate < bill.invoiceDate) return "The due date is before the invoice date.";
  return null;
}

export const findVendor = (vendors: Vendor[], name: string) =>
  vendors.find((vendor) => vendor.DisplayName === name.trim());

export const findAccount = (accounts: Account[]) =>
  accounts.find((account) => account.FullyQualifiedName === EXPENSE_ACCOUNT);

// Loose on case and spaces: here a false match is safer than a second bill.
const docNumber = (value: string) => value.trim().toLowerCase();

export const findBill = (bills: ExistingBill[], invoiceNumber: string) =>
  bills.find((bill) => docNumber(bill.DocNumber ?? "") === docNumber(invoiceNumber));

export const sameAmount = (a: number, b: number) => Math.round(a * 100) === Math.round(b * 100);

export function billPayload(proposal: Proposal, note: string) {
  return {
    VendorRef: { value: proposal.vendorId },
    DocNumber: proposal.invoiceNumber,
    TxnDate: proposal.invoiceDate,
    // Without one, QuickBooks makes the bill due on its own date.
    ...(proposal.dueDate ? { DueDate: proposal.dueDate } : {}),
    PrivateNote: note,
    Line: proposal.lines.map((line) => ({
      DetailType: "AccountBasedExpenseLineDetail",
      Amount: line.amount,
      Description: `${line.quantity} × ${line.description}`.slice(0, 4000),
      AccountBasedExpenseLineDetail: { AccountRef: { value: proposal.accountId } },
    })),
  };
}
