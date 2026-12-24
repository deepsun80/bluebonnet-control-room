import { Fragment } from "react";
import { Arrow, LayerBox } from "@/components/boxes";
import { harness, sources, steps, supporting } from "@/lib/control-room";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">How an invoice reaches the ledger</h1>
      <p className="max-w-2xl text-base leading-7">
        A document passes checks in code and a person before anything is written to the ledger.
      </p>

      <section aria-label="Sources" className="flex flex-col gap-3 lg:flex-row">
        <LayerBox layer={sources.documents} />
        <LayerBox layer={sources.tracker} />
        <LayerBox layer={sources.ledger} />
      </section>
      <p className="text-sm text-zinc-600">
        ↓ Documents and rows go in. Only approved bills go out to QuickBooks. ↑
      </p>

      <section className="rounded-2xl border-2 border-sky-400 p-4">
        <h2 className="font-semibold">{harness.name}</h2>
        <p className="mb-4 text-sm leading-6">
          {harness.note} · Building now · Sprint {harness.sprint}
        </p>
        <ol className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
          {steps.map((step, index) => (
            <Fragment key={step.name}>
              {index > 0 && <Arrow />}
              <li
                className={`flex-1 rounded-xl border-2 p-3 ${
                  step.control
                    ? "border-violet-600 bg-violet-600 text-white"
                    : "border-zinc-300 bg-white"
                }`}
              >
                <h3 className="font-semibold">{step.name}</h3>
                <p className="text-sm leading-6">{step.note}</p>
              </li>
            </Fragment>
          ))}
        </ol>
        <p className="mt-3 text-sm text-zinc-600">A filled box is where a run can be stopped.</p>
      </section>

      <p className="text-sm text-zinc-600">Supporting layers, added one sprint at a time.</p>
      <section aria-label="Supporting layers" className="flex flex-col gap-3 lg:flex-row">
        {supporting.map((layer) => (
          <LayerBox key={layer.name} layer={layer} />
        ))}
      </section>
    </main>
  );
}
