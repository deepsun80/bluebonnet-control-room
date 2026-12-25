// Writes to the run and step rows. Shared by the workflow and the app.
import "server-only";
import { supabaseServer } from "./supabase/server";

export type StepName = "extract" | "guardrails" | "propose" | "approve" | "act";

export const now = () => new Date().toISOString();

export async function done<T>(query: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

/** Creates the step row, or updates only the given columns if it exists. */
export async function writeStep(runId: string, step: StepName, fields: Record<string, unknown>) {
  await done(
    supabaseServer()
      .from("run_steps")
      .upsert({ run_id: runId, step, ...fields }, { onConflict: "run_id,step" }),
  );
}

export async function setRun(runId: string, fields: Record<string, unknown>) {
  await done(supabaseServer().from("runs").update(fields).eq("id", runId));
}
