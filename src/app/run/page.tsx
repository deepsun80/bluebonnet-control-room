import { LoaderCircle } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Fragment, Suspense } from "react";
import { Arrow } from "@/components/boxes";
import { steps } from "@/lib/control-room";
import { listDocuments, type DocumentRow } from "@/lib/documents";
import { UploadForm } from "./upload-form";

export const metadata: Metadata = { title: "Run · Bluebonnet Control Room" };

type State = "waiting" | "running" | "passed" | "blocked" | "needs you";

const stateStyles: Record<State, string> = {
  waiting: "border-zinc-300 bg-white text-zinc-500",
  running: "border-sky-400 bg-sky-50",
  passed: "border-emerald-400 bg-emerald-50",
  blocked: "border-red-500 bg-red-50",
  "needs you": "border-amber-500 bg-amber-100",
};

function Harness() {
  return (
    <section aria-label="Harness" className="rounded-2xl border-2 border-zinc-300 p-4">
      <h2 className="mb-4 font-semibold">Harness</h2>
      <ol className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
        {steps.map((step, index) => {
          // Nothing runs yet. Sprint 1 reads each state from run_steps.
          const state: State = "waiting";
          return (
            <Fragment key={step.name}>
              {index > 0 && <Arrow />}
              <li className={`flex-1 rounded-xl border-2 p-3 ${stateStyles[state]}`}>
                <h3 className="font-semibold">{step.name}</h3>
                <p className="text-sm leading-6">{step.note}</p>
                <p className="mt-2 text-sm font-medium first-letter:uppercase">{state}</p>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </section>
  );
}

async function Documents() {
  await connection();
  let documents: DocumentRow[];
  try {
    documents = await listDocuments();
  } catch (error) {
    console.error("[documents]", error);
    return <p className="text-sm text-red-700">The documents could not be read.</p>;
  }
  if (documents.length === 0) return <p className="text-sm text-zinc-600">No invoices yet.</p>;

  return (
    <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
      {documents.map((document) => (
        <li key={document.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
          <span className="min-w-0 flex-1 break-words font-medium">{document.file_name}</span>
          <span className="font-mono text-zinc-500">{document.sha256.slice(0, 12)}</span>
          <span className="rounded-md bg-zinc-100 px-2 py-0.5 first-letter:uppercase">
            {document.status}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default function Run() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Run</h1>
      <p className="max-w-2xl text-base leading-7">
        Upload an invoice. The steps below do not run yet.
      </p>

      <UploadForm />

      <Harness />

      <h2 className="mt-2 font-semibold">Uploaded invoices</h2>
      <Suspense
        fallback={
          <p className="flex items-center gap-2 text-sm text-zinc-600">
            <LoaderCircle aria-hidden className="size-5 animate-spin text-sky-600" />
            Reading documents…
          </p>
        }
      >
        <Documents />
      </Suspense>

      <p className="text-sm text-zinc-600">
        QuickBooks: nothing is written until the bill is approved.
      </p>
    </main>
  );
}
