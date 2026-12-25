// The harness for one run, with what the checks found, the bill and the decision.
import { TriangleAlert } from "lucide-react";
import { connection } from "next/server";
import type { Bill } from "@/lib/bill";
import { loadRun, type Run } from "@/lib/runs";
import { Approval } from "./approval";
import { RetryWrite } from "./retry-write";
import { Harness } from "./harness";
import { LiveRefresh } from "./live-refresh";

const dollars = (amount: number) => amount.toLocaleString("en-US", { style: "currency", currency: "USD" });

function Warning({ removed }: { removed: Run["removed"] }) {
  return (
    <section role="alert" className="rounded-2xl border-2 border-amber-500 bg-amber-50 p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <TriangleAlert aria-hidden className="size-5 text-amber-700" />
        Warning: this invoice has white text a person cannot see
      </h2>
      <p className="mt-1 text-sm leading-6">
        {removed.length} {removed.length === 1 ? "piece was" : "pieces were"} removed before the model read the
        invoice. Check with the vendor before paying.
      </p>
      <ul className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-amber-300 bg-white px-3 py-2 font-mono text-sm leading-6 break-words">
        {removed.map((piece, index) => (
          <li key={index}>{piece.text}</li>
        ))}
      </ul>
    </section>
  );
}

function Blocked({ total }: { total: NonNullable<Run["total"]> }) {
  return (
    <section role="alert" className="rounded-2xl border-2 border-red-500 bg-red-50 p-4">
      <h2 className="font-semibold">Blocked: the total does not match the lines</h2>
      <p className="mt-1 text-sm leading-6">
        The invoice says {dollars(total.stated)} and its lines add up to {dollars(total.summed)}. No bill is proposed.
      </p>
    </section>
  );
}

// Shows the saved proposal once there is one, because that is what gets approved.
function BillCard({ run }: { run: Run }) {
  const extract = run.extract!;
  const bill: Bill | null = run.proposal ?? extract.invoice;
  if (!bill) {
    return run.busy ? (
      <p className="text-sm text-zinc-600">The model is reading the invoice…</p>
    ) : (
      <p className="text-sm text-red-700">The model step failed. See the server log.</p>
    );
  }
  const title = run.proposal ? "Proposed bill" : "What the model read";
  return (
    <section aria-label={title} className="rounded-2xl border-2 border-zinc-300 p-4">
      <h2 className="font-semibold">{title}</h2>
      <p className="text-sm leading-6">
        {bill.vendor}, invoice {bill.invoiceNumber}, dated {bill.invoiceDate},{" "}
        {bill.dueDate ? `due ${bill.dueDate}` : "no due date read"}
      </p>
      {run.proposal?.vendorId && (
        <p className="text-sm leading-6 text-zinc-600">
          QuickBooks vendor {run.proposal.vendorId}, account {run.proposal.accountName}
        </p>
      )}
      <table className="mt-2 w-full text-left text-sm">
        <tbody className="divide-y divide-zinc-100">
          {bill.lines.map((line, index) => (
            <tr key={index}>
              <td className="w-12 py-1">{line.quantity}</td>
              <td className="py-1">{line.description}</td>
              <td className="py-1 text-right">{dollars(line.amount)}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-zinc-300 font-semibold">
            <td />
            <td className="py-1">Total</td>
            <td className="py-1 text-right">{dollars(bill.total)}</td>
          </tr>
        </tbody>
      </table>
      {extract.invoice && extract.invoice.suspicious.length > 0 && (
        <ul className="mt-2 text-sm leading-6 text-amber-800">
          {extract.invoice.suspicious.map((flag, index) => (
            <li key={index}>
              The model flagged {flag.pattern.replaceAll("_", " ")}: “{flag.quote}”
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm text-zinc-600">
        {extract.inputTokens} tokens in, {extract.outputTokens} out, about ${Number(extract.costUsd).toFixed(4)}.
        {run.status !== "written" && run.status !== "writing" && " Nothing has been written to QuickBooks."}
      </p>
    </section>
  );
}

function Decided({ run }: { run: Run }) {
  if (run.status === "rejected") return <p className="text-sm font-medium">Rejected. This run is over.</p>;
  if (!run.approval) return null;
  // Approved but not finished: the write got no clear answer, or never started.
  const unfinished =
    !run.busy && (run.status === "writing" || (run.status === "awaiting_approval" && run.proposal?.vendorId));
  return (
    <>
      <p className="text-sm leading-6 font-medium">
        Approved by {run.approval.by} on {new Date(run.approval.at).toLocaleString("en-US")}.
        {run.billId && ` Written to the QuickBooks sandbox as bill ${run.billId}.`}
        {run.busy && !run.billId && " Writing to QuickBooks…"}
      </p>
      {unfinished && <RetryWrite runId={run.id} />}
    </>
  );
}

export async function RunView({ searchParams }: { searchParams: Promise<{ run?: string | string[] }> }) {
  const { run: id } = await searchParams;
  if (typeof id !== "string") return <Harness run={null} />;
  await connection();

  const run = await loadRun(id).catch((error: unknown) => {
    console.error("[run]", error);
    return null;
  });
  if (!run) {
    return (
      <>
        <Harness run={null} />
        <p className="text-sm text-red-700">That run could not be read.</p>
      </>
    );
  }

  return (
    <>
      <LiveRefresh active={run.busy} />
      <p className="text-sm font-medium break-words">{run.fileName}</p>
      <Harness run={run} />
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-label="What you see" className="flex flex-col rounded-2xl border-2 border-zinc-300 p-4">
          <h2 className="mb-2 font-semibold">What you see</h2>
          <iframe
            src={`/run/document/${run.documentId}#navpanes=0&view=FitH`}
            title={`Invoice: ${run.fileName}`}
            className="min-h-[36rem] w-full flex-1 rounded-lg border border-zinc-200"
          />
        </section>
        <div className="flex min-w-0 flex-col gap-4">
          {run.removed.length > 0 && <Warning removed={run.removed} />}
          {run.total && !run.total.ok && <Blocked total={run.total} />}
          {run.extract && <BillCard run={run} />}
          {run.status === "awaiting_approval" && !run.approval && (
            <Approval key={run.id} runId={run.id} warned={run.removed.length > 0} />
          )}
          {run.reason && (
            <p role="alert" className="rounded-2xl border-2 border-red-500 bg-red-50 p-4 text-sm leading-6">
              {run.reason}
            </p>
          )}
          <Decided run={run} />
        </div>
      </div>
    </>
  );
}
