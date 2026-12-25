import { Fragment } from "react";
import { Arrow } from "@/components/boxes";
import { steps } from "@/lib/control-room";
import type { Run } from "@/lib/runs";

type State = "waiting" | "running" | "passed" | "warning" | "failed";

const stateStyles: Record<State, string> = {
  waiting: "border-zinc-300 bg-white text-zinc-500",
  running: "border-sky-400 bg-sky-50",
  passed: "border-emerald-400 bg-emerald-50",
  warning: "border-amber-500 bg-amber-100",
  failed: "border-red-500 bg-red-50",
};

function stateOf(name: string, run: Run | null): State {
  if (name === "Guardrails" && run?.guardrails) {
    return run.guardrails.removed.length > 0 ? "warning" : "passed";
  }
  const stored = name === "Extract" ? run?.extract?.state : undefined;
  return stored === "passed" || stored === "failed" || stored === "running" ? stored : "waiting";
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
