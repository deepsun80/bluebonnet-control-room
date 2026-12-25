// One run: read the file, check it, ask the model, and write down each step.
import "server-only";
import { loadDocument } from "./documents";
import { extractInvoice, MODEL } from "./extract/model";
import { prepare } from "./extract/prepare";
import { readPdf } from "./extract/reader";
import type { ExtractedInvoice } from "./extract/shape";
import { supabaseServer } from "./supabase/server";

export type Removed = { text: string; color: string; size: number };

export type Run = {
  id: string;
  documentId: string;
  fileName: string;
  extract: {
    state: string;
    invoice: ExtractedInvoice | null;
    inputTokens: number | null;
    outputTokens: number | null;
    costUsd: number | null;
  } | null;
  guardrails: { state: string; removed: Removed[] } | null;
};

const now = () => new Date().toISOString();

async function done<T>(query: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

/** Returns the run id, also when a step failed: the failure is part of the record. */
export async function startRun(documentId: string): Promise<string> {
  const file = await loadDocument(documentId);
  if (!file) throw new Error("No such document.");

  const supabase = supabaseServer();
  const run = await done(supabase.from("runs").insert({ document_id: documentId }).select("id").single());
  const runId: string = run!.id;
  const step = () => supabase.from("run_steps");

  await done(
    step().insert({ run_id: runId, step: "extract", state: "running", started_at: now(), input_summary: { model: MODEL } }),
  );
  try {
    // The check runs before the model call: removed text is never sent.
    const startedAt = now();
    const { text, removed } = prepare(await readPdf(file.bytes));
    await done(
      step().insert({
        run_id: runId,
        step: "guardrails",
        state: "passed",
        started_at: startedAt,
        ended_at: now(),
        output_summary: { removed: removed.map(({ text, color, size }) => ({ text, color, size })) },
      }),
    );

    const result = await extractInvoice(text);
    await done(
      step()
        .update({
          state: "passed",
          ended_at: now(),
          output_summary: { invoice: result.invoice },
          input_tokens: result.inputTokens,
          output_tokens: result.outputTokens,
          cost_usd: result.costUsd,
        })
        .eq("run_id", runId)
        .eq("step", "extract"),
    );
    await done(supabase.from("runs").update({ invoice_number: result.invoice.invoiceNumber }).eq("id", runId));
  } catch (error) {
    console.error("[run]", error);
    await done(step().update({ state: "failed", ended_at: now() }).eq("run_id", runId).eq("step", "extract"));
    await done(supabase.from("runs").update({ status: "failed" }).eq("id", runId));
  }
  return runId;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function loadRun(id: string): Promise<Run | null> {
  if (!UUID.test(id)) return null;
  const supabase = supabaseServer();
  const run = await done(supabase.from("runs").select("id, document_id").eq("id", id).maybeSingle());
  if (!run) return null;
  const document = await done(supabase.from("documents").select("file_name").eq("id", run.document_id).single());
  const steps = await done(
    supabase.from("run_steps").select("step, state, output_summary, input_tokens, output_tokens, cost_usd").eq("run_id", id),
  );
  const extract = steps!.find((row) => row.step === "extract");
  const guardrails = steps!.find((row) => row.step === "guardrails");
  return {
    id,
    documentId: run.document_id,
    fileName: document!.file_name,
    extract: extract
      ? {
          state: extract.state,
          invoice: extract.output_summary?.invoice ?? null,
          inputTokens: extract.input_tokens,
          outputTokens: extract.output_tokens,
          costUsd: extract.cost_usd,
        }
      : null,
    guardrails: guardrails ? { state: guardrails.state, removed: guardrails.output_summary?.removed ?? [] } : null,
  };
}
