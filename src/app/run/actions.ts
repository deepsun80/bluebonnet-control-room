"use server";

import { revalidatePath } from "next/cache";
import { saveDocument, type UploadResult } from "@/lib/documents";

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
