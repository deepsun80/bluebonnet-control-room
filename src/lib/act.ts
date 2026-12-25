// Act: write the approved bill to QuickBooks, once.
// Safe to call again: it checks the database and QuickBooks before it writes.
import "server-only";
import { billPayload, findBill, sameAmount, type ExistingBill, type Proposal } from "./bill";
import { createBill, listBills, QuickBooksRefused } from "./quickbooks";
import { done, now, setRun, writeStep } from "./run-store";
import { supabaseServer } from "./supabase/server";

const stop = (runId: string, state: "blocked" | "failed", reason: string) =>
  writeStep(runId, "act", { state, ended_at: now(), output_summary: { reason } });

export async function writeBill(runId: string): Promise<void> {
  const supabase = supabaseServer();
  const run = await done(
    supabase
      .from("runs")
      .select("status, approved_by, approved_at, proposed_bill, document_id")
      .eq("id", runId)
      .single(),
  );
  const proposal: Proposal | null = run!.proposed_bill;
  // No recorded approval, no write. The database constraint says the same.
  if (!run!.approved_at || !proposal?.vendorId) return;
  if (run!.status !== "awaiting_approval" && run!.status !== "writing") return;
  const retrying = run!.status === "writing";

  const record = async (bill: ExistingBill) => {
    await setRun(runId, { status: "written", qbo_bill_id: bill.Id });
    await done(supabase.from("documents").update({ status: "billed" }).eq("id", run!.document_id));
    // The bill exists either way, so a wrong total is recorded and flagged, not hidden.
    if (!sameAmount(bill.TotalAmt, proposal.total)) {
      await stop(runId, "failed", `Bill ${bill.Id} has a different total from the approved one. Check it now.`);
      return;
    }
    await writeStep(runId, "act", { state: "passed", ended_at: now(), output_summary: { billId: bill.Id } });
  };

  await writeStep(runId, "act", { state: "running", started_at: now(), output_summary: null });

  let existing: ExistingBill | undefined;
  try {
    existing = findBill(await listBills(proposal.vendorId), proposal.invoiceNumber);
  } catch (error) {
    console.error("[act]", error);
    // On a first try nothing was sent. On a retry the earlier attempt is still unknown.
    if (!retrying) await setRun(runId, { status: "failed" });
    await stop(runId, "failed", "QuickBooks could not be read. See the server log.");
    return;
  }
  if (existing) {
    // Our own note means an earlier attempt succeeded and we never heard back.
    if (existing.PrivateNote?.includes(runId)) return record(existing);
    await setRun(runId, { status: "blocked" });
    await stop(runId, "blocked", `QuickBooks already has this invoice number as bill ${existing.Id}.`);
    return;
  }

  if (!retrying) {
    const { data, error } = await supabase
      .from("runs")
      .update({ status: "writing" })
      .eq("id", runId)
      .eq("status", "awaiting_approval")
      .not("approved_at", "is", null)
      .select("id");
    // 23505: the unique index, so another run of this invoice got there first.
    if (error?.code === "23505") {
      await setRun(runId, { status: "blocked" });
      await stop(runId, "blocked", "Another run of this invoice is writing it or has written it.");
      return;
    }
    if (error) throw error;
    if (!data?.length) return;
  }

  const note = `Bluebonnet Control Room run ${runId}, approved by ${run!.approved_by} at ${run!.approved_at}`;
  let bill: ExistingBill;
  try {
    bill = await createBill(billPayload(proposal, note), runId);
  } catch (error) {
    console.error("[act]", error);
    if (error instanceof QuickBooksRefused) {
      await setRun(runId, { status: "failed" });
      await stop(runId, "failed", `Nothing was written. ${error.message}`);
      return;
    }
    // Stays "writing", which keeps any other run of this invoice out.
    await stop(runId, "failed", "No clear answer from QuickBooks. The bill may or may not exist.");
    return;
  }
  await record(bill);
}
