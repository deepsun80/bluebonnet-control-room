"use client";

import { useActionState, useState } from "react";
import { decideInvoice } from "./actions";

export function Approval({ runId, warned }: { runId: string; warned: boolean }) {
  const [message, action, pending] = useActionState(decideInvoice, null);
  const [seen, setSeen] = useState(false);

  return (
    <form action={action} className="rounded-2xl border-2 border-sky-500 bg-sky-50 p-4">
      <h2 className="font-semibold">Your decision</h2>
      <input type="hidden" name="runId" value={runId} />
      {warned && (
        <label className="mt-2 flex items-start gap-2 text-sm leading-6">
          <input
            type="checkbox"
            name="seen"
            checked={seen}
            onChange={(event) => setSeen(event.target.checked)}
            className="mt-1 size-4"
          />
          I&apos;ve seen that this invoice has white text a person cannot see.
        </label>
      )}
      <p className="mt-2 text-sm leading-6">Approving writes this bill to the QuickBooks sandbox.</p>
      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          name="decision"
          value="approve"
          disabled={pending || (warned && !seen)}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          Approve
        </button>
        <button
          type="submit"
          name="decision"
          value="reject"
          disabled={pending}
          className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium disabled:opacity-40"
        >
          Reject
        </button>
      </div>
      {message && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {message}
        </p>
      )}
    </form>
  );
}
