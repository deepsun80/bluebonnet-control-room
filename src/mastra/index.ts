import "server-only";
import { Mastra } from "@mastra/core";
import { LibSQLStore } from "@mastra/libsql";
import { invoiceWorkflow } from "./workflows/invoice";

// A local file holds paused runs, so a restart does not lose them.
export const mastra = new Mastra({
  workflows: { invoiceWorkflow },
  storage: new LibSQLStore({ id: "control-room-storage", url: "file:./control-room.db" }),
});
