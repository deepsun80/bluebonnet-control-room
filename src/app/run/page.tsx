import type { Metadata } from "next";
import { Fragment } from "react";
import { Arrow } from "@/components/boxes";
import { steps } from "@/lib/control-room";

export const metadata: Metadata = { title: "Run · Bluebonnet Control Room" };

type State = "waiting" | "running" | "passed" | "blocked" | "needs you";

const stateStyles: Record<State, string> = {
  waiting: "border-zinc-300 bg-white text-zinc-500",
  running: "border-sky-400 bg-sky-50",
  passed: "border-emerald-400 bg-emerald-50",
  blocked: "border-red-500 bg-red-50",
  "needs you": "border-amber-500 bg-amber-100",
};

// A made-up moment in a run, until Sprint 1 reads real rows.
const example: Record<string, State> = {
  Extract: "passed",
  Guardrails: "passed",
  Propose: "passed",
  Approve: "needs you",
  Act: "waiting",
};

export default function Run() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Run</h1>
      <p className="max-w-2xl text-base leading-7">
        INV-48213 · Barton Ridge Climate Supply · $17,650.00
      </p>
      <p className="text-sm text-zinc-600">
        A static preview of the run screen. Nothing here is live yet.
      </p>

      <section aria-label="Harness" className="rounded-2xl border-2 border-zinc-300 p-4">
        <h2 className="mb-4 font-semibold">Harness</h2>
        <ol className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
          {steps.map((step, index) => {
            const state = example[step.name];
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

      <p className="text-sm text-zinc-600">
        QuickBooks: nothing is written until the bill is approved.
      </p>
    </main>
  );
}
