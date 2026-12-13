import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import path from "node:path";
import { ApiError, query, toResponse } from "@/lib/api";
import { BUCKET, db, must } from "@/lib/supabase";

export async function GET(req: Request) {
  try {
    const id = query(req).get("id") ?? "";
    const doc = must<{ filename: string; storage_path: string | null } | null>(
      await db().from("documents").select("filename,storage_path").eq("id", id).maybeSingle(),
    );
    if (!doc) throw new ApiError(404, "Dokumen tidak ditemukan.");

    if (doc.storage_path) {
      const signed = await db().storage.from(BUCKET).createSignedUrl(doc.storage_path, 3600);
      if (!signed.data) throw new ApiError(502, "Gagal membuat tautan PDF.");
      return Response.redirect(signed.data.signedUrl, 302);
    }

    const file = path.join(process.cwd(), "materials", "original", path.basename(doc.filename));
    const info = await stat(file).catch(() => null);
    if (!info) throw new ApiError(404, "File PDF tidak ada di storage maupun di materials/original.");
    return new Response(Readable.toWeb(createReadStream(file)) as unknown as ReadableStream, {
      headers: { "Content-Type": "application/pdf", "Content-Length": String(info.size) },
    });
  } catch (e) {
    return toResponse(e);
  }
}
