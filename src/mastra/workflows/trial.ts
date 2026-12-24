import { createStep, createWorkflow } from "@mastra/core/workflows";
import { z } from "zod";

// Sprint 0 trial only: three steps, a pause for approval, and a pretend write.

const bill = z.object({ invoiceNumber: z.string(), total: z.number() });
const decision = bill.extend({ approved: z.boolean() });

const propose = createStep({
  id: "propose",
  inputSchema: bill,
  outputSchema: bill,
  execute: async ({ inputData }) => inputData,
});

const approve = createStep({
  id: "approve",
  inputSchema: bill,
  resumeSchema: z.object({ approved: z.boolean() }),
  outputSchema: decision,
  execute: async ({ inputData, resumeData, suspend }) => {
    if (!resumeData) return await suspend({});
    return { ...inputData, approved: resumeData.approved };
  },
});

const act = createStep({
  id: "act",
  inputSchema: decision,
  outputSchema: z.object({ written: z.boolean() }),
  execute: async ({ inputData }) => {
    if (!inputData.approved) return { written: false };
    console.log(`[trial] pretend write of ${inputData.invoiceNumber}`);
    return { written: true };
  },
});

export const trialWorkflow = createWorkflow({
  id: "trial",
  inputSchema: bill,
  outputSchema: z.object({ written: z.boolean() }),
})
  .then(propose)
  .then(approve)
  .then(act)
  .commit();
