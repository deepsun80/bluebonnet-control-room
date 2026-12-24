import type { Metadata } from "next";
import { CircleCheck, CircleDashed, CircleX, ScrollText } from "lucide-react";
import { connection } from "next/server";
import { Fragment, Suspense } from "react";
import { Arrow } from "@/components/boxes";
import { readDatabase, type Database, type TableName } from "@/lib/supabase/access";

export const metadata: Metadata = { title: "Data · Bluebonnet Control Room" };

// Plain words for each table. Keep in step with supabase/migrations.
const about: Record<TableName, { row: string; why: string; keeps: string[] }> = {
  documents: {
    row: "One invoice file",
    why: "Spots the same file arriving twice",
    keeps: ["File name", "Fingerprint of the file", "Status"],
  },
  runs: {
    row: "One attempt to make a bill",
    why: "Records what was proposed and who approved it",
    keeps: ["Proposed bill", "Approver and time", "QuickBooks bill number"],
  },
  run_steps: {
    row: "One step of an attempt",
    why: "What the run screen is drawn from",
    keeps: ["Step and state", "What went in and out", "Tokens, cost and time"],
  },
};

const rules = [
  "A bill cannot be written without a recorded approval.",
  "One document and invoice number can be written only once.",
  "The app cannot delete records.",
];

type Result = "pass" | "fail" | "unchecked";

function Check({ result, children }: { result: Result; children: string }) {
  const Icon = { pass: CircleCheck, fail: CircleX, unchecked: CircleDashed }[result];
  const colour = { pass: "text-emerald-600", fail: "text-red-600", unchecked: "text-zinc-400" }[
    result
  ];
  const label = { pass: "Passed", fail: "Failed", unchecked: "Not checked" }[result];
  return (
    <li className="flex items-start gap-3 text-sm leading-6">
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${colour}`} />
      <span>
        {children} <span className="font-medium">{label}.</span>
      </span>
    </li>
  );
}

function View({ database }: { database: Database }) {
  const tables = database.connected ? database.tables : [];
  const created = tables.length > 0 && tables.every((table) => table.exists);
  const status = !database.connected
    ? "No database connected"
    : created
      ? "Connected. Three tables are in place."
      : "Connected. The tables are not created yet.";

  const browserResult: Result = !created
    ? "unchecked"
    : tables.some((table) => table.browser === "open")
      ? "fail"
      : tables.every((table) => table.browser === "refused")
        ? "pass"
        : "unchecked";
  const bucket = database.connected ? database.bucket : "missing";

  return (
    <>
      <p role="status" className="text-base font-medium">
        {status}
      </p>

      <ol className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
        {(Object.keys(about) as TableName[]).map((name, index) => {
          const table = tables.find((item) => item.table === name);
          const exists = table?.exists ?? false;
          return (
            <Fragment key={name}>
              {index > 0 && <Arrow />}
              <li
                className={`flex-1 rounded-xl border-2 p-4 ${
                  exists ? "border-sky-400 bg-sky-50" : "border-dashed border-zinc-300 text-zinc-500"
                }`}
              >
                <h2 className="font-mono font-semibold">{name}</h2>
                <p className="text-sm font-medium leading-6">{about[name].row}</p>
                <p className="text-sm leading-6">{about[name].why}</p>
                <ul className="mt-3 list-disc pl-5 text-sm leading-6">
                  {about[name].keeps.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p className="mt-3 text-sm font-medium">
                  {exists ? `${table?.rows ?? 0} rows` : "Not created"}
                </p>
              </li>
            </Fragment>
          );
        })}
      </ol>

      <section className="rounded-2xl border-2 border-zinc-300 p-4">
        <h2 className="mb-3 font-semibold">Checked just now, on the live database</h2>
        <ul className="flex flex-col gap-2">
          <Check result={browserResult}>The browser key is refused on every table.</Check>
          <Check
            result={bucket === "private" ? "pass" : bucket === "public" ? "fail" : "unchecked"}
          >
            Invoice files are stored privately.
          </Check>
        </ul>
      </section>

      <section className="rounded-2xl border-2 border-violet-300 p-4">
        <h2 className="mb-1 font-semibold">Rules written into the database</h2>
        <p className="mb-3 text-sm leading-6 text-zinc-600">
          Tested on a throwaway copy. This page does not test them live.
        </p>
        <ul className="flex flex-col gap-2">
          {rules.map((rule) => (
            <li key={rule} className="flex items-start gap-3 text-sm leading-6">
              <ScrollText aria-hidden className="mt-0.5 size-5 shrink-0 text-violet-600" />
              {rule}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

// Read on every visit, so the page never shows a stale answer.
async function Live() {
  await connection();
  return <View database={await readDatabase()} />;
}

export default function Data() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">What gets stored</h1>
      <p className="max-w-2xl text-base leading-7">
        Three tables, and who can reach them. Only the server can read or write.
      </p>
      <Suspense fallback={<p className="text-sm text-zinc-600">Checking the database…</p>}>
        <Live />
      </Suspense>
    </main>
  );
}
