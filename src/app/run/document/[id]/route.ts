// Shows one stored invoice. The server fetches it from the private bucket, so no
// storage link exists to be shared. There is no sign-in: local use only.
import { loadDocument } from "@/lib/documents";

export async function GET(_request: Request, context: RouteContext<"/run/document/[id]">) {
  const { id } = await context.params;
  const file = await loadDocument(id).catch((error: unknown) => {
    console.error("[document]", error);
    return null;
  });
  if (!file) return new Response("No such invoice.", { status: 404 });

  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline",
      // Never treat the file as anything but a PDF, keep no copy, and let only this app frame it.
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "X-Frame-Options": "SAMEORIGIN",
    },
  });
}
