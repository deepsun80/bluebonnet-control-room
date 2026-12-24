import "server-only";
import { Mastra } from "@mastra/core";
import { LibSQLStore } from "@mastra/libsql";
import { trialWorkflow } from "./workflows/trial";

export const mastra = new Mastra({
  workflows: { trialWorkflow },
  storage: new LibSQLStore({ id: "trial-storage", url: "file:./mastra-trial.db" }),
});
