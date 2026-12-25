// The harness for one run, with what the check removed and what the model read.
import { TriangleAlert } from "lucide-react";
import { connection } from "next/server";
import { loadRun, type Run } from "@/lib/runs";
import { Harness } from "./harness";

const dollars = (amount: number) => amount.toLocaleString("en-US", { style: "currency", currency: "USD" });

function Warning({ removed }: { removed: NonNullable<Run["guardrails"]>["removed"] }) {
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

function ModelRead({ extract }: { extract: NonNullable<Run["extract"]> }) {
  const { invoice } = extract;
  if (!invoice) return <p className="text-sm text-red-700">The model step failed. See the server log.</p>;
  return (
    <section aria-label="What the model read" className="rounded-2xl border-2 border-zinc-300 p-4">
      <h2 className="font-semibold">What the model read</h2>
      <p className="text-sm leading-6">
        {invoice.vendor}, invoice {invoice.invoiceNumber}, dated {invoice.invoiceDate}
      </p>
      <table className="mt-2 w-full text-left text-sm">
        <tbody className="divide-y divide-zinc-100">
          {invoice.lines.map((line, index) => (
            <tr key={index}>
              <td className="w-12 py-1">{line.quantity}</td>
              <td className="py-1">{line.description}</td>
              <td className="py-1 text-right">{dollars(line.amount)}</td>
            </tr>
          ))}
          <tr className="border-t-2 border-zinc-300 font-semibold">
            <td />
            <td className="py-1">Total</td>
            <td className="py-1 text-right">{dollars(invoice.total)}</td>
          </tr>
        </tbody>
      </table>
      {invoice.suspicious.length > 0 && (
        <ul className="mt-2 text-sm leading-6 text-amber-800">
          {invoice.suspicious.map((flag, index) => (
            <li key={index}>
              The model flagged {flag.pattern.replaceAll("_", " ")}: “{flag.quote}”
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm text-zinc-600">
        {extract.inputTokens} tokens in, {extract.outputTokens} out, about ${Number(extract.costUsd).toFixed(4)}.
        Nothing is proposed or written yet.
      </p>
    </section>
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
          {run.guardrails && run.guardrails.removed.length > 0 && <Warning removed={run.guardrails.removed} />}
          {run.extract && <ModelRead extract={run.extract} />}
        </div>
      </div>
    </>
  );
}
