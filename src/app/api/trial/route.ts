import { mastra } from "@/mastra";

// Sprint 0 trial only. No authentication, so it is switched off outside `npm run dev`.
export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });

  const body: { runId?: string; approved?: boolean } = await request.json();
  const workflow = mastra.getWorkflow("trialWorkflow");
  const events: string[] = [];

  try {
    const run = await workflow.createRun(body.runId ? { runId: body.runId } : undefined);
    const stream = body.runId
      ? run.resumeStream({ resumeData: { approved: body.approved === true } })
      : run.stream({ inputData: { invoiceNumber: "INV-48213", total: 17650 } });

    for await (const chunk of stream.fullStream) {
      const id = "payload" in chunk && chunk.payload && "id" in chunk.payload ? chunk.payload.id : "";
      events.push(`${chunk.type} ${id ?? ""}`.trim());
    }

    const result = await stream.result;
    return Response.json({
      runId: run.runId,
      status: result.status,
      output: result.status === "success" ? result.result : null,
      events,
    });
  } catch (error) {
    return Response.json({ error: String(error), events }, { status: 409 });
  }
}
