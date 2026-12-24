// The architecture as data: the map and the run screen both read from here.
// Change a status as each layer gets built.

export type Status = "built" | "current" | "planned";

export type Layer = {
  name: string;
  note: string;
  status: Status;
  sprint: number;
};

export type Step = {
  name: string;
  note: string;
  // A control is a place where something can be stopped. It is drawn filled.
  control: boolean;
};

export const sources = {
  documents: { name: "Documents", note: "Invoices as PDFs", status: "current", sprint: 1 },
  tracker: { name: "Tracker sheet", note: "Client list", status: "planned", sprint: 4 },
  ledger: { name: "QuickBooks", note: "The ledger (sandbox)", status: "current", sprint: 1 },
} satisfies Record<string, Layer>;

export const harness: Layer = {
  name: "Harness",
  note: "The fixed steps around the model",
  status: "current",
  sprint: 1,
};

export const steps: Step[] = [
  { name: "Extract", note: "Model reads the invoice. It has no tools.", control: false },
  { name: "Guardrails", note: "Checks in code", control: true },
  { name: "Propose", note: "A draft bill", control: false },
  { name: "Approve", note: "A person decides", control: true },
  { name: "Act", note: "Writes the approved bill", control: false },
];

export const supporting: Layer[] = [
  { name: "Policy", note: "Numbered rules that checks and tests cite", status: "planned", sprint: 2 },
  { name: "Observability", note: "Who, what, tokens and cost", status: "planned", sprint: 3 },
  { name: "Source of truth", note: "Each figure keeps its page", status: "planned", sprint: 4 },
  { name: "Evals", note: "One test per rule", status: "planned", sprint: 5 },
];
