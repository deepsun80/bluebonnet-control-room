import { listTables, readConnection, readTable } from "@/lib/supabase/access";

// Local check of the database, as raw JSON. Switched off outside `npm run dev`.
export async function GET() {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });

  const connection = await readConnection();
  if (!connection.connected) return Response.json(connection, { status: 500 });
  const tables = await Promise.all(
    ((await listTables()) ?? []).map(async (table) => ({
      ...table,
      ...(await readTable(table.name)),
    })),
  );
  return Response.json({ ...connection, tables });
}
