import { readDatabase } from "@/lib/supabase/access";

// Local check of the database, as raw JSON. Switched off outside `npm run dev`.
export async function GET() {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });

  const database = await readDatabase();
  return Response.json(database, { status: database.connected ? 200 : 500 });
}
