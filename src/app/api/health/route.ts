import { supabaseServer } from "@/lib/supabase/server";

// Local check that the database connection works. Switched off outside `npm run dev`.
export async function GET() {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });

  try {
    const { error } = await supabaseServer().storage.listBuckets();
    if (error) throw error;
    return Response.json({ supabase: "connected" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ supabase: "not connected", message }, { status: 500 });
  }
}
