// Starts a run, records the decision on it, retries a write, and reads it back.
import "server-only";
import { after } from "next/server";
import { mastra } from "@/mastra";
import { writeBill } from "./act";
import type { Proposal } from "./bill";
import type { ExtractedInvoice } from "./extract/shape";
import type { TotalCheck } from "./guardrails/total";
import { done, now, setRun, writeStep } from "./run-store";
import { supabaseServer } from "./supabase/server";

export type Removed = { text: string; color: string; size: number };

export type Run = {
  id: string;
  documentId: string;
  fileName: string;
  status: string;
  /** Something is still running, so the page should keep looking. */
  busy: boolean;
  proposal: Proposal | null;
  billId: string | null;
  /** Why Propose or Act stopped. */
  reason: string | null;
  approval: { by: string; at: string } | null;
  steps: Partial<Record<string, string>>;
  extract: {
    invoice: ExtractedInvoice | null;
    inputTokens: number | null;
    outputTokens: number | null;
    costUsd: number | null;
  } | null;
  removed: Removed[];
  total: TotalCheck | null;
};

// Work older than this is treated as stopped, so the page does not wait for ever.
const STALE_AFTER_MS = 60_000;
const isRecent = (at: string | null) => at !== null && Date.now() - Date.parse(at) < STALE_AFTER_MS;

// There is no sign-in, so there is no real name to record.
const REVIEWER = "local reviewer";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Returns as soon as the run exists. The workflow carries on after the response, so the page can follow it. */
export async function startRun(documentId: string): Promise<string> {
  if (!UUID.test(documentId)) throw new Error("No such document.");
  const supabase = supabaseServer();
  const row = await done(supabase.from("runs").insert({ document_id: documentId }).select("id").single());
  const runId: string = row!.id;

  after(async () => {
    try {
      const run = await mastra.getWorkflow("invoiceWorkflow").createRun();
      await setRun(runId, { workflow_run_id: run.runId });
      const result = await run.start({ inputData: { runId, documentId } });
      if (result.status === "failed") throw result.error;
    } catch (error) {
      console.error("[run]", error);
      // A failed step is part of the record.
      await done(
        supabase.from("run_steps").update({ state: "failed", ended_at: now() }).eq("run_id", runId).eq("state", "running"),
      );
      await setRun(runId, { status: "failed" });
    }
  });
  return runId;
}

/** Records one decision per run. Returns why it was refused, or null. */
export async function decideRun(runId: string, decision: "approve" | "reject", seen: boolean): Promise<string | null> {
  const run = await loadRun(runId);
  if (!run) return "No such run.";
  if (decision === "approve" && run.removed.length > 0 && !seen) return "Tick the box before approving.";

  const at = now();
  const supabase = supabaseServer();
  // One conditional update, so two clicks or two tabs cannot both decide.
  const changed = await done(
    supabase
      .from("runs")
      .update(decision === "approve" ? { approved_by: REVIEWER, approved_at: at } : { status: "rejected" })
      .eq("id", runId)
      .eq("status", "awaiting_approval")
      .is("approved_at", null)
      .select("document_id, workflow_run_id"),
  );
  if (!changed?.length) return "This run is not waiting for a decision.";

  await writeStep(runId, "approve", {
    state: decision === "approve" ? "passed" : "blocked",
    ended_at: at,
    output_summary: { decision, by: REVIEWER, sawWarning: run.removed.length > 0 && seen },
  });
  if (decision === "reject") {
    await done(supabase.from("documents").update({ status: "rejected" }).eq("id", changed[0].document_id));
  }

  // Marked before the response, so the page sees work in progress straight away.
  if (decision === "approve") await writeStep(runId, "act", { state: "running", started_at: now() });

  after(async () => {
    try {
      const workflow = mastra.getWorkflow("invoiceWorkflow");
      const paused = await workflow.createRun({ runId: changed[0].workflow_run_id });
      const result = await paused.resume({ step: "approve", resumeData: { decided: true } });
      if (result.status === "failed") throw result.error;
    } catch (error) {
      // The decision is already recorded above, so it stands.
      console.error("[decide]", error);
      if (decision === "approve") {
        const reason = "The write did not finish. You can try it again.";
        await writeStep(runId, "act", { state: "failed", ended_at: now(), output_summary: { reason } });
      }
    }
  });
  return null;
}

/** For a write that got no clear answer. writeBill checks everything itself. */
export async function retryWrite(runId: string): Promise<void> {
  if (!UUID.test(runId)) throw new Error("No such run.");
  await writeBill(runId);
}

export async function loadRun(id: string): Promise<Run | null> {
  if (!UUID.test(id)) return null;
  const supabase = supabaseServer();
  const run = await done(
    supabase
      .from("runs")
      .select("document_id, status, proposed_bill, approved_by, approved_at, qbo_bill_id, created_at")
      .eq("id", id)
      .maybeSingle(),
  );
  if (!run) return null;
  const document = await done(supabase.from("documents").select("file_name").eq("id", run.document_id).single());
  const steps = await done(
    supabase.from("run_steps").select("step, state, started_at, output_summary, input_tokens, output_tokens, cost_usd").eq("run_id", id),
  );
  const extract = steps!.find((row) => row.step === "extract");
  const guardrails = steps!.find((row) => row.step === "guardrails");
  return {
    id,
    documentId: run.document_id,
    fileName: document!.file_name,
    status: run.status,
    busy:
      (run.status === "running" && isRecent(run.created_at)) ||
      steps!.some((row) => row.state === "running" && isRecent(row.started_at)),
    proposal: run.proposed_bill,
    billId: run.qbo_bill_id,
    reason:
      steps!.find((row) => row.step === "act")?.output_summary?.reason ??
      steps!.find((row) => row.step === "propose")?.output_summary?.reason ??
      null,
    approval: run.approved_at ? { by: run.approved_by, at: run.approved_at } : null,
    steps: Object.fromEntries(steps!.map((row) => [row.step, row.state])),
    extract: extract
      ? {
          invoice: extract.output_summary?.invoice ?? null,
          inputTokens: extract.input_tokens,
          outputTokens: extract.output_tokens,
          costUsd: extract.cost_usd,
        }
      : null,
    removed: guardrails?.output_summary?.removed ?? [],
    total: guardrails?.output_summary?.total ?? null,
  };
}
