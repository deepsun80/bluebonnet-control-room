// Extract, check, propose, pause for a person, then write.
// Mastra saves what passes between steps, so only ids and the extracted fields do:
// never the file, and never the text the check removed.
import "server-only";
import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";
import { writeBill } from "@/lib/act";
import { billProblem, EXPENSE_ACCOUNT, findAccount, findBill, findVendor, type Bill, type Proposal } from "@/lib/bill";
import { loadDocument } from "@/lib/documents";
import { extractInvoice, MODEL } from "@/lib/extract/model";
import { prepare } from "@/lib/extract/prepare";
import { readPdf } from "@/lib/extract/reader";
import { extractedInvoice } from "@/lib/extract/shape";
import { checkTotal } from "@/lib/guardrails/total";
import { listAccounts, listBills, listVendors } from "@/lib/quickbooks";
import { done, now, setRun, writeStep } from "@/lib/run-store";
import { supabaseServer } from "@/lib/supabase/server";

const ref = z.object({ runId: z.string(), documentId: z.string() });
const read = ref.extend({ invoice: extractedInvoice });

const extract = createStep({
  id: "extract",
  inputSchema: ref,
  outputSchema: read,
  execute: async ({ inputData }) => {
    const { runId, documentId } = inputData;
    await writeStep(runId, "extract", { state: "running", started_at: now(), input_summary: { model: MODEL } });

    const file = await loadDocument(documentId);
    if (!file) throw new Error("No such document.");

    // The white-text check runs before the model call: removed text is never sent.
    const startedAt = now();
    const { text, removed } = prepare(await readPdf(file.bytes));
    await writeStep(runId, "guardrails", {
      state: "running",
      started_at: startedAt,
      output_summary: { removed: removed.map(({ text, color, size }) => ({ text, color, size })) },
    });

    const result = await extractInvoice(text);
    await writeStep(runId, "extract", {
      state: "passed",
      ended_at: now(),
      output_summary: { invoice: result.invoice },
      input_tokens: result.inputTokens,
      output_tokens: result.outputTokens,
      cost_usd: result.costUsd,
    });
    await setRun(runId, { invoice_number: result.invoice.invoiceNumber });
    return { runId, documentId, invoice: result.invoice };
  },
});

const guardrails = createStep({
  id: "guardrails",
  inputSchema: read,
  outputSchema: read,
  execute: async ({ inputData, bail }) => {
    const { runId, documentId, invoice } = inputData;
    const total = checkTotal(invoice);
    const row = await done(
      supabaseServer().from("run_steps").select("output_summary").eq("run_id", runId).eq("step", "guardrails").single(),
    );
    await writeStep(runId, "guardrails", {
      state: total.ok ? "passed" : "blocked",
      ended_at: now(),
      output_summary: { ...row!.output_summary, total },
    });
    if (total.ok) return inputData;

    await setRun(runId, { status: "blocked" });
    await done(supabaseServer().from("documents").update({ status: "blocked" }).eq("id", documentId));
    return bail(inputData);
  },
});

// Looks up where the bill would go, so the person approves exactly what gets written.
async function placeBill(bill: Bill): Promise<{ proposal: Proposal } | { reason: string }> {
  const problem = billProblem(bill);
  if (problem) return { reason: problem };
  const [vendors, accounts] = await Promise.all([listVendors(), listAccounts()]);
  const vendor = findVendor(vendors, bill.vendor);
  // A new payee is a classic fraud route, so the app never creates one.
  if (!vendor) return { reason: "This vendor is not in QuickBooks. A person has to add it there first." };
  const account = findAccount(accounts);
  if (!account) return { reason: `The account ${EXPENSE_ACCOUNT} is not in QuickBooks.` };
  const existing = findBill(await listBills(vendor.Id), bill.invoiceNumber);
  if (existing) return { reason: `QuickBooks already has this invoice number as bill ${existing.Id}.` };
  return { proposal: { ...bill, vendorId: vendor.Id, accountId: account.Id, accountName: account.FullyQualifiedName } };
}

const propose = createStep({
  id: "propose",
  inputSchema: read,
  outputSchema: ref,
  execute: async ({ inputData, bail }) => {
    const { runId, documentId, invoice } = inputData;
    const { vendor, invoiceNumber, invoiceDate, dueDate, lines, total } = invoice;
    await writeStep(runId, "propose", { state: "running", started_at: now() });

    let placed;
    try {
      placed = await placeBill({ vendor, invoiceNumber, invoiceDate, dueDate, lines, total });
    } catch (error) {
      const reason = "QuickBooks could not be read. See the server log.";
      await writeStep(runId, "propose", { state: "failed", ended_at: now(), output_summary: { reason } });
      throw error;
    }
    if ("reason" in placed) {
      await writeStep(runId, "propose", { state: "blocked", ended_at: now(), output_summary: { reason: placed.reason } });
      await setRun(runId, { status: "blocked" });
      return bail({ runId, documentId });
    }

    // What the person approves is this column, and Act writes only from it.
    await setRun(runId, { proposed_bill: placed.proposal, status: "awaiting_approval" });
    await writeStep(runId, "propose", { state: "passed", ended_at: now() });
    await writeStep(runId, "approve", { state: "needs_approval", started_at: now() });
    return { runId, documentId };
  },
});

const approve = createStep({
  id: "approve",
  inputSchema: ref,
  outputSchema: ref,
  // The resume message carries no decision. The database row is the record.
  resumeSchema: z.object({ decided: z.literal(true) }),
  execute: async ({ inputData, resumeData, suspend, bail }) => {
    if (!resumeData) return await suspend({});
    const row = await done(
      supabaseServer().from("runs").select("status, approved_at").eq("id", inputData.runId).single(),
    );
    if (row!.status === "rejected") return bail(inputData);
    if (!row!.approved_at) return await suspend({});
    return inputData;
  },
});

const act = createStep({
  id: "act",
  inputSchema: ref,
  outputSchema: ref,
  // writeBill checks the approval itself, so reaching this step is not enough.
  execute: async ({ inputData }) => {
    await writeBill(inputData.runId);
    return inputData;
  },
});

export const invoiceWorkflow = createWorkflow({ id: "invoice", inputSchema: ref, outputSchema: ref })
  .then(extract)
  .then(guardrails)
  .then(propose)
  .then(approve)
  .then(act)
  .commit();
