"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveDocument, type UploadResult } from "@/lib/documents";
import { decideRun, retryWrite, startRun } from "@/lib/runs";

// A server action can be called by a direct POST, not only by the form, so
// saveDocument does every check itself. There is no sign-in: local use only.
export async function uploadInvoice(
  _previous: UploadResult | null,
  formData: FormData,
): Promise<UploadResult> {
  const file = formData.get("invoice");
  if (!(file instanceof File)) return { ok: false, message: "Choose a PDF first." };

  try {
    const result = await saveDocument(file);
    if (result.ok) revalidatePath("/run");
    return result;
  } catch (error) {
    console.error("[upload]", error);
    return { ok: false, message: "The upload failed. See the server log." };
  }
}

/** Also callable by a direct POST. It spends model tokens: local use only. */
export async function runInvoice(_previous: string | null, formData: FormData): Promise<string | null> {
  let runId: string;
  try {
    runId = await startRun(String(formData.get("documentId")));
  } catch (error) {
    console.error("[run]", error);
    return "The run could not start. See the server log.";
  }
  // Outside the try: redirect works by throwing.
  redirect(`/run?run=${runId}`);
}

/** Also callable by a direct POST, so decideRun checks everything itself. Local use only. */
export async function decideInvoice(_previous: string | null, formData: FormData): Promise<string | null> {
  const runId = String(formData.get("runId"));
  const decision = formData.get("decision");
  if (decision !== "approve" && decision !== "reject") return "Unknown decision.";

  try {
    const refused = await decideRun(runId, decision, formData.get("seen") === "on");
    if (refused) return refused;
  } catch (error) {
    console.error("[decide]", error);
    return "The decision could not be saved. See the server log.";
  }
  redirect(`/run?run=${runId}`);
}

/** Also callable by a direct POST. writeBill refuses a run that was not approved. */
export async function retryInvoiceWrite(_previous: string | null, formData: FormData): Promise<string | null> {
  const runId = String(formData.get("runId"));
  try {
    await retryWrite(runId);
  } catch (error) {
    console.error("[retry]", error);
    return "The retry failed. See the server log.";
  }
  redirect(`/run?run=${runId}`);
}
