import { createClient } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";

const tables = ["documents", "runs", "run_steps"] as const;

// Local check of the database access rules. Switched off outside `npm run dev`.
// Expected: the server can read every table, and the browser key is refused.
export async function GET() {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });

  try {
    const server = supabaseServer();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const browser = url && publicKey ? createClient(url, publicKey) : null;

    const access = await Promise.all(
      tables.map(async (table) => {
        const asServer = await server.from(table).select("id").limit(1);
        const asBrowser = browser ? await browser.from(table).select("id").limit(1) : null;
        return {
          table,
          server: asServer.error ? asServer.error.message : "can read",
          // 42501 is Postgres for "permission denied".
          browser: !asBrowser
            ? "not checked (no publishable key)"
            : asBrowser.error?.code === "42501"
              ? "refused"
              : (asBrowser.error?.message ?? "CAN READ"),
        };
      }),
    );
    return Response.json({ access });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ message }, { status: 500 });
  }
}
