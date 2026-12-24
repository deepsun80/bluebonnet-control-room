// Asks the real project what exists and who can reach it.
// Used by the Data page and the local health check, so both report the same facts.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseServer } from "./server";

export const tableNames = ["documents", "runs", "run_steps"] as const;
export type TableName = (typeof tableNames)[number];

export type TableAccess = {
  table: TableName;
  exists: boolean;
  rows: number | null;
  // What the publishable key gets. "open" means it could read, which is a fault.
  browser: "refused" | "open" | "unknown";
};

export type Database =
  | { connected: false }
  | { connected: true; tables: TableAccess[]; bucket: "private" | "public" | "missing" };

// PostgREST and Postgres codes.
const NO_SUCH_TABLE = "PGRST205";
const PERMISSION_DENIED = "42501";

export async function readDatabase(): Promise<Database> {
  try {
    const server = supabaseServer();
    // Fails if the URL or secret key is wrong.
    const { data: buckets, error } = await server.storage.listBuckets();
    if (error) throw error;
    const invoices = buckets.find((bucket) => bucket.id === "invoices");

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const browser = url && publicKey ? createClient(url, publicKey) : null;

    const tables = await Promise.all(
      tableNames.map(async (table): Promise<TableAccess> => {
        const asServer = await server.from(table).select("id", { count: "exact" }).limit(1);
        if (asServer.error?.code === NO_SUCH_TABLE) {
          return { table, exists: false, rows: null, browser: "unknown" };
        }
        if (asServer.error) throw asServer.error;

        const asBrowser = browser ? await browser.from(table).select("id").limit(1) : null;
        return {
          table,
          exists: true,
          rows: asServer.count,
          browser:
            asBrowser?.error?.code === PERMISSION_DENIED
              ? "refused"
              : asBrowser && !asBrowser.error
                ? "open"
                : "unknown",
        };
      }),
    );

    return {
      connected: true,
      tables,
      bucket: !invoices ? "missing" : invoices.public ? "public" : "private",
    };
  } catch (error) {
    // Logged on the server only. The page never shows connection details.
    console.error("[database]", error);
    return { connected: false };
  }
}
