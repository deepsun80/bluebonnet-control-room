// Asks the real project what exists and who can reach it.
// Used by the Data page and the local health check, so both report the same facts.
// Each question is separate so the page can show answers as they arrive.
// cache() makes parts of one page share an answer instead of asking twice.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { supabaseServer } from "./server";

export type Column = { name: string; type: string; note: string };

// Everything here comes from the database: names, columns and comments.
export type TableInfo = {
  name: string;
  about: string[]; // the table's comment, one entry per line
  columns: Column[];
  references: string[];
};

export type TableAccess = {
  rows: number | null;
  // What the publishable key gets. "open" means it could read, which is a fault.
  browser: "refused" | "open" | "unknown";
};

export type Connection =
  | { connected: false }
  | { connected: true; bucket: "private" | "public" | "missing" };

// Postgres code.
const PERMISSION_DENIED = "42501";

export const readConnection = cache(async (): Promise<Connection> => {
  try {
    // Fails if the URL or secret key is wrong.
    const { data: buckets, error } = await supabaseServer().storage.listBuckets();
    if (error) throw error;
    const invoices = buckets.find((bucket) => bucket.id === "invoices");
    return {
      connected: true,
      bucket: !invoices ? "missing" : invoices.public ? "public" : "private",
    };
  } catch (error) {
    // Logged on the server only. The page never shows connection details.
    console.error("[database]", error);
    return { connected: false };
  }
});

type ApiDescription = {
  definitions?: Record<
    string,
    {
      description?: string;
      properties: Record<string, { format?: string; type?: string; description?: string }>;
    }
  >;
};

// PostgREST appends "Note: This is a Primary Key..." to comments. Keep only ours.
const comment = (text = "") => text.split("Note:")[0].trim();

// Asks the database which tables the server can see. Returns null if it cannot ask.
export const listTables = cache(async (): Promise<TableInfo[] | null> => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  try {
    const response = await fetch(`${url}/rest/v1/`, { headers: { apikey: key } });
    if (!response.ok) throw new Error(`Table list failed with status ${response.status}`);
    const { definitions = {} }: ApiDescription = await response.json();

    const tables = Object.entries(definitions).map(([name, table]): TableInfo => {
      const columns = Object.entries(table.properties);
      return {
        name,
        about: comment(table.description).split("\n").filter(Boolean),
        columns: columns.map(([column, detail]) => ({
          name: column,
          type: detail.format ?? detail.type ?? "",
          note: comment(detail.description),
        })),
        references: columns.flatMap(([, detail]) => {
          const match = detail.description?.match(/<fk table='([^']+)'/);
          return match ? [match[1]] : [];
        }),
      };
    });

    // A table comes after the tables it points to.
    const depth = (name: string, seen: string[] = []): number => {
      const table = tables.find((item) => item.name === name);
      if (!table || seen.includes(name)) return 0;
      const parents = table.references.map((parent) => 1 + depth(parent, [...seen, name]));
      return Math.max(0, ...parents);
    };
    return tables.sort((a, b) => depth(a.name) - depth(b.name) || a.name.localeCompare(b.name));
  } catch (error) {
    console.error("[database]", error);
    return null;
  }
});

export const readTable = cache(async (table: string): Promise<TableAccess> => {
  const unknown: TableAccess = { rows: null, browser: "unknown" };
  try {
    const asServer = await supabaseServer()
      .from(table)
      .select("*", { count: "exact" })
      .limit(1);
    if (asServer.error) throw asServer.error;

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const asBrowser =
      url && publicKey ? await createClient(url, publicKey).from(table).select("*").limit(1) : null;

    return {
      rows: asServer.count,
      browser:
        asBrowser?.error?.code === PERMISSION_DENIED
          ? "refused"
          : asBrowser && !asBrowser.error
            ? "open"
            : "unknown",
    };
  } catch (error) {
    console.error("[database]", table, error);
    return unknown;
  }
});
