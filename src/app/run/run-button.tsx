"use client";

import { LoaderCircle, Play } from "lucide-react";
import { useActionState } from "react";
import { runInvoice } from "./actions";

export function RunButton({ documentId }: { documentId: string }) {
  const [error, action, pending] = useActionState(runInvoice, null);

  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="documentId" value={documentId} />
      <button
        type="submit"
        disabled={pending}
        className="flex items-center gap-2 rounded-full border border-zinc-300 bg-white px-3 py-1 text-sm font-medium disabled:opacity-60"
      >
        {pending ? (
          <LoaderCircle aria-hidden className="size-4 animate-spin" />
        ) : (
          <Play aria-hidden className="size-4" />
        )}
        {pending ? "Running…" : "Run"}
      </button>
      <p role="status" className="text-sm font-medium text-red-700">
        {error}
      </p>
    </form>
  );
}
