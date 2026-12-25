import { LoaderCircle } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listDocuments, type DocumentRow } from "@/lib/documents";
import { Harness } from "./harness";
import { RunButton } from "./run-button";
import { RunView } from "./run-view";
import { UploadForm } from "./upload-form";

export const metadata: Metadata = { title: "Run · Bluebonnet Control Room" };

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
          <a
            href={`/run/document/${document.id}`}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-sky-700 underline"
          >
            View
          </a>
          <RunButton documentId={document.id} />
        </li>
      ))}
    </ul>
  );
}

export default function Run({ searchParams }: PageProps<"/run">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Run</h1>
      <p className="max-w-2xl text-base leading-7">
        Upload an invoice, then run it. The run pauses for your approval, then writes the bill to the QuickBooks sandbox.
      </p>

      <UploadForm />

      <Suspense fallback={<Harness run={null} />}>
        <RunView searchParams={searchParams} />
      </Suspense>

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
