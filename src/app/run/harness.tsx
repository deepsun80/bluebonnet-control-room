import { Fragment } from "react";
import { Arrow } from "@/components/boxes";
import { steps } from "@/lib/control-room";
import type { Run } from "@/lib/runs";

type State =
  | "waiting"
  | "running"
  | "passed"
  | "warning"
  | "blocked"
  | "failed"
  | "waiting for you"
  | "approved"
  | "written"
  | "rejected";

const stateStyles: Record<State, string> = {
  waiting: "border-zinc-300 bg-white text-zinc-500",
  running: "animate-pulse border-sky-400 bg-sky-50",
  passed: "border-emerald-400 bg-emerald-50",
  warning: "border-amber-500 bg-amber-100",
  blocked: "border-red-500 bg-red-50",
  failed: "border-red-500 bg-red-50",
  "waiting for you": "border-sky-500 bg-sky-100",
  approved: "border-emerald-400 bg-emerald-50",
  written: "border-emerald-400 bg-emerald-50",
  rejected: "border-red-500 bg-red-50",
};

// The step names on screen are the stored step names with a capital.
function stateOf(name: string, run: Run | null): State {
  const stored = run?.steps[name.toLowerCase()];
  if (name === "Approve") {
    if (stored === "needs_approval") return "waiting for you";
    if (stored === "passed") return "approved";
    if (stored === "blocked") return "rejected";
  }
  if (name === "Act" && stored === "passed") return "written";
  // The white-text check is done by then, but the total check waits for the model.
  if (name === "Guardrails" && stored === "running" && run!.steps.extract === "running") return "waiting";
  if (name === "Guardrails" && stored === "passed" && run!.removed.length > 0) return "warning";
  return stored === "passed" || stored === "blocked" || stored === "failed" || stored === "running"
    ? stored
    : "waiting";
}

export function Harness({ run }: { run: Run | null }) {
  return (
    <section aria-label="Harness" className="rounded-2xl border-2 border-zinc-300 p-4">
      <h2 className="mb-4 font-semibold">Harness</h2>
      <ol className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
        {steps.map((step, index) => {
          const state = stateOf(step.name, run);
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
