import type { Metadata } from "next";
import {
  ChevronRight,
  CircleCheck,
  CircleDashed,
  CircleX,
  LoaderCircle,
  ScrollText,
} from "lucide-react";
import { connection } from "next/server";
import { Fragment, Suspense } from "react";
import { Arrow } from "@/components/boxes";
import { listTables, readConnection, readTable, type TableInfo } from "@/lib/supabase/access";

export const metadata: Metadata = { title: "Data · Bluebonnet Control Room" };

const rules = [
  "A bill cannot be written without a recorded approval.",
  "One document and invoice number can be written only once.",
  "The app cannot delete records.",
];

type Result = "pass" | "fail" | "unchecked";

function Spinner() {
  return <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin text-sky-600" />;
}

function Loading({ children }: { children: string }) {
  return (
    <span className="flex items-center gap-2">
      <Spinner />
      {children}
    </span>
  );
}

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

function PendingCheck({ children }: { children: string }) {
  return (
    <li className="flex items-start gap-3 text-sm leading-6">
      <span className="mt-0.5">
        <Spinner />
      </span>
      <span>{children}</span>
    </li>
  );
}

const browserRule = "The browser key is refused on every table.";
const bucketRule = "Invoice files are stored privately.";

// Each component below calls connection() so it is read on every visit,
// never at build time, and the page never shows a stale answer.

function Headline({ result, children }: { result: Result; children: string }) {
  const Icon = { pass: CircleCheck, fail: CircleX, unchecked: CircleDashed }[result];
  const style = {
    pass: "border-emerald-300 bg-emerald-50 text-emerald-800",
    fail: "border-red-500 bg-red-50 text-red-800",
    unchecked: "border-zinc-300 bg-zinc-50 text-zinc-700",
  }[result];
  return (
    <span className={`flex items-center gap-3 rounded-xl border-2 p-3 ${style}`}>
      <Icon aria-hidden className="size-5 shrink-0" />
      {children}
    </span>
  );
}

async function readAll() {
  const tables = (await listTables()) ?? [];
  return Promise.all(tables.map((table) => readTable(table.name)));
}

// The headline is only green when everything below it is.
async function Summary() {
  await connection();
  if ((await listTables()) === null) {
    return <Headline result="unchecked">Connected, but the tables could not be listed.</Headline>;
  }
  const tables = await readAll();
  const database = await readConnection();
  const bucket = database.connected ? database.bucket : "missing";

  const problems = [
    tables.some((table) => table.browser === "open") && "the browser key can read data",
    bucket === "public" && "invoice files are public",
  ].filter(Boolean);
  if (problems.length > 0) {
    return <Headline result="fail">{`Security check failed: ${problems.join(" and ")}.`}</Headline>;
  }
  if (tables.length === 0) {
    return <Headline result="unchecked">Connected. No tables yet.</Headline>;
  }
  const complete = bucket === "private" && tables.every((table) => table.browser === "refused");
  return complete ? (
    <Headline result="pass">{`Connected. ${tables.length} tables found and both checks passed.`}</Headline>
  ) : (
    <Headline result="unchecked">Connected. Some security checks could not run.</Headline>
  );
}

async function Status() {
  await connection();
  const database = await readConnection();
  if (!database.connected) return <Headline result="unchecked">No database connected</Headline>;
  return (
    <Suspense fallback={<Loading>Connected. Checking the tables…</Loading>}>
      <Summary />
    </Suspense>
  );
}

// "file_name" reads as "File name". A few abbreviations need help.
const fieldWords: Record<string, string> = { id: "ID", qbo: "QuickBooks", sha256: "SHA-256", usd: "(USD)" };

function fieldName(name: string) {
  const words = name
    .split("_")
    .map((word) => fieldWords[word] ?? word)
    .join(" ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// Database type names in plain words. Anything unlisted is shown as it is.
const typeNames: Record<string, string> = {
  uuid: "ID",
  text: "Text",
  "timestamp with time zone": "Date and time",
  jsonb: "Details",
  integer: "Number",
  int32: "Number",
  bigint: "Number",
  int64: "Number",
  numeric: "Amount",
};

const typeName = (type: string) => typeNames[type] ?? type;

function Card({
  table,
  open = false,
  children,
}: {
  table: TableInfo;
  open?: boolean;
  children: React.ReactNode;
}) {
  const [row, ...why] = table.about;
  const described = table.columns.filter((column) => column.note);
  return (
    <li
      className={`flex-1 rounded-xl border-2 p-4 ${
        open ? "border-red-500 bg-red-50" : "border-sky-400 bg-sky-50"
      }`}
    >
      <h2 className="font-mono font-semibold">{table.name}</h2>
      <p className="text-sm font-medium leading-6">{row ?? "No description in the database"}</p>
      {why.map((line) => (
        <p key={line} className="text-sm leading-6">
          {line}
        </p>
      ))}
      {described.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {described.map((column) => (
            <li key={column.name} className="rounded-full border border-zinc-200 bg-white px-3 py-1">
              {column.note}
            </li>
          ))}
        </ul>
      )}
      <details className="group mt-3 text-sm">
        <summary className="flex cursor-pointer list-none items-center gap-1 font-medium [&::-webkit-details-marker]:hidden">
          <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
          All {table.columns.length} fields
        </summary>
        <ul className="mt-2 divide-y divide-zinc-100 rounded-lg border border-zinc-200 bg-white">
          {table.columns.map((column) => (
            <li key={column.name} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="min-w-0 break-words font-medium">{fieldName(column.name)}</span>
              <span className="shrink-0 rounded-md bg-zinc-100 px-2 py-0.5 text-zinc-600">
                {typeName(column.type)}
              </span>
            </li>
          ))}
        </ul>
      </details>
      <div className="mt-3 text-sm font-medium">{children}</div>
    </li>
  );
}

async function LiveCard({ table }: { table: TableInfo }) {
  await connection();
  const access = await readTable(table.name);
  return (
    <Card table={table} open={access.browser === "open"}>
      {access.rows === null ? "Rows could not be counted" : `${access.rows} rows`}
      {access.browser === "open" && <p className="text-red-700">Readable with the browser key</p>}
    </Card>
  );
}

function Placeholder({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-zinc-300 p-6 text-sm text-zinc-600">
      {children}
    </div>
  );
}

// One card for each table the database reports. Nothing is listed in this file.
async function Tables() {
  await connection();
  const tables = await listTables();
  if (tables === null) return <Placeholder>No tables can be read.</Placeholder>;
  if (tables.length === 0) return <Placeholder>No tables yet.</Placeholder>;
  return (
    <ol className="flex flex-col gap-2 lg:flex-row lg:items-start">
      {tables.map((table, index) => (
        <Fragment key={table.name}>
          {index > 0 && <Arrow />}
          <Suspense
            fallback={
              <Card table={table}>
                <Loading>Counting rows…</Loading>
              </Card>
            }
          >
            <LiveCard table={table} />
          </Suspense>
        </Fragment>
      ))}
    </ol>
  );
}

async function BrowserCheck() {
  await connection();
  const tables = await readAll();
  const result: Result = tables.some((table) => table.browser === "open")
    ? "fail"
    : tables.length > 0 && tables.every((table) => table.browser === "refused")
      ? "pass"
      : "unchecked";
  return <Check result={result}>{browserRule}</Check>;
}

async function BucketCheck() {
  await connection();
  const database = await readConnection();
  const bucket = database.connected ? database.bucket : "missing";
  return (
    <Check result={bucket === "private" ? "pass" : bucket === "public" ? "fail" : "unchecked"}>
      {bucketRule}
    </Check>
  );
}

export default function Data() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">What gets stored</h1>
      <p className="max-w-2xl text-base leading-7">
        The tables in the database, and who can reach them. Only the server can read or write.
      </p>

      <div role="status" className="text-base font-medium">
        <Suspense fallback={<Loading>Connecting to the database…</Loading>}>
          <Status />
        </Suspense>
      </div>

      <Suspense
        fallback={
          <Placeholder>
            <Loading>Reading tables from the database…</Loading>
          </Placeholder>
        }
      >
        <Tables />
      </Suspense>

      <section className="rounded-2xl border-2 border-zinc-300 p-4">
        <h2 className="mb-3 font-semibold">Checked on each visit, on the live database</h2>
        <ul className="flex flex-col gap-2">
          <Suspense fallback={<PendingCheck>{browserRule}</PendingCheck>}>
            <BrowserCheck />
          </Suspense>
          <Suspense fallback={<PendingCheck>{bucketRule}</PendingCheck>}>
            <BucketCheck />
          </Suspense>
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
    </main>
  );
}
