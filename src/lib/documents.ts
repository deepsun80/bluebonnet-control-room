// Saving and listing invoice files. Server only: it uses the secret key.
import "server-only";
import { createHash } from "node:crypto";
import { supabaseServer } from "./supabase/server";

// The bucket has the same limit, so it holds even if this check is skipped.
export const MAX_BYTES = 2 * 1024 * 1024;

export type DocumentRow = {
  id: string;
  file_name: string;
  sha256: string;
  status: string;
  created_at: string;
};

export type UploadResult = { ok: boolean; message: string };

const UNIQUE_VIOLATION = "23505";

export async function saveDocument(file: File): Promise<UploadResult> {
  if (file.size === 0) return { ok: false, message: "Choose a PDF first." };
  if (file.size > MAX_BYTES) return { ok: false, message: "That file is over 2 MB." };

  const bytes = Buffer.from(await file.arrayBuffer());
  // Check the content, not the name or the type the browser claims.
  if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
    return { ok: false, message: "That file is not a PDF." };
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const supabase = supabaseServer();

  const existing = await supabase.from("documents").select("id").eq("sha256", sha256).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return { ok: false, message: "This exact file is already uploaded." };

  // Stored under its fingerprint, so the sender's file name never becomes a path.
  const path = `${sha256}.pdf`;
  const stored = await supabase.storage
    .from("invoices")
    .upload(path, bytes, { contentType: "application/pdf", upsert: true });
  if (stored.error) throw stored.error;

  const inserted = await supabase
    .from("documents")
    .insert({ file_name: file.name.slice(0, 200), file_path: path, sha256 });
  if (inserted.error?.code === UNIQUE_VIOLATION) {
    return { ok: false, message: "This exact file is already uploaded." };
  }
  if (inserted.error) throw inserted.error;

  return { ok: true, message: "Uploaded." };
}

export async function listDocuments(): Promise<DocumentRow[]> {
  const { data, error } = await supabaseServer()
    .from("documents")
    .select("id, file_name, sha256, status, created_at")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return data;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The stored file for one document, or null when there is no such document. */
export async function loadDocument(id: string): Promise<{ fileName: string; bytes: Uint8Array } | null> {
  if (!UUID.test(id)) return null;
  const supabase = supabaseServer();

  const row = await supabase.from("documents").select("file_name, file_path").eq("id", id).maybeSingle();
  if (row.error) throw row.error;
  if (!row.data) return null;

  const file = await supabase.storage.from("invoices").download(row.data.file_path);
  if (file.error) throw file.error;
  return { fileName: row.data.file_name, bytes: new Uint8Array(await file.data.arrayBuffer()) };
}
