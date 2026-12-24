import type { Layer } from "@/lib/control-room";

const layerStyles = {
  built: "border-emerald-300 bg-emerald-50",
  current: "border-sky-400 bg-sky-50",
  planned: "border-dashed border-zinc-300 bg-white text-zinc-500",
};

export function LayerBox({ layer }: { layer: Layer }) {
  const label = { built: "Built", current: "Building now", planned: "Planned" }[layer.status];
  return (
    <div className={`flex-1 rounded-xl border-2 p-4 ${layerStyles[layer.status]}`}>
      <h3 className="font-semibold">{layer.name}</h3>
      <p className="text-sm leading-6">{layer.note}</p>
      <p className="mt-2 text-sm font-medium">
        {label} · Sprint {layer.sprint}
      </p>
    </div>
  );
}

// Points down when boxes are stacked and right when they sit in a row.
export function Arrow() {
  return (
    <span aria-hidden className="self-center text-xl text-zinc-400 rotate-90 lg:rotate-0">
      →
    </span>
  );
}
