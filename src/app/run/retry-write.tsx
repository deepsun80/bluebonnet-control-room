"use client";

import { useActionState } from "react";
import { retryInvoiceWrite } from "./actions";

export function RetryWrite({ runId }: { runId: string }) {
  const [message, action, pending] = useActionState(retryInvoiceWrite, null);

  return (
    <form action={action}>
      <input type="hidden" name="runId" value={runId} />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
      >
        Try the write again
      </button>
      {message && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {message}
        </p>
      )}
    </form>
  );
}
