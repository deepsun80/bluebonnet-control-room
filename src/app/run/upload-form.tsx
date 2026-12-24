"use client";

import { LoaderCircle, Upload } from "lucide-react";
import { useActionState } from "react";
import { uploadInvoice } from "./actions";

export function UploadForm() {
  const [result, action, pending] = useActionState(uploadInvoice, null);

  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input
        type="file"
        name="invoice"
        accept="application/pdf"
        required
        aria-label="Invoice PDF"
        className="text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border file:border-zinc-300 file:bg-white file:px-4 file:py-2 file:text-sm file:font-medium"
      />
      <button
        type="submit"
        disabled={pending}
        className="flex items-center gap-2 rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
      >
        {pending ? (
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
        ) : (
          <Upload aria-hidden className="size-4" />
        )}
        {pending ? "Uploading…" : "Upload invoice"}
      </button>
      <p
        role="status"
        className={`text-sm font-medium ${result?.ok ? "text-emerald-700" : "text-red-700"}`}
      >
        {pending ? "" : result?.message}
      </p>
    </form>
  );
}
