import { ApiError, query, throttle, toResponse } from "@/lib/api";
import { markSchema } from "@/lib/schemas";
import { db, must } from "@/lib/supabase";

export async function GET(req: Request) {
  try {
    const rows = must(
      await db()
        .from("page_marks")
        .select("page,bookmarked,note")
        .eq("document_id", query(req).get("document") ?? "")
        .order("page"),
    );
    return Response.json({ marks: rows });
  } catch (e) {
    return toResponse(e);
  }
}

export async function PUT(req: Request) {
  try {
    throttle(req, 120);
    const parsed = markSchema.safeParse(await req.json());
    if (!parsed.success) throw new ApiError(400, "Permintaan tidak valid.");
    const { document, page, bookmarked, note } = parsed.data;

    const table = db().from("page_marks");
    if (!bookmarked && !note.trim()) {
      must(await table.delete().eq("document_id", document).eq("page", page));
    } else {
      must(
        await table.upsert(
          { document_id: document, page, bookmarked, note, updated_at: new Date().toISOString() },
          { onConflict: "document_id,page" },
        ),
      );
    }
    return Response.json({ ok: true });
  } catch (e) {
    return toResponse(e);
  }
}
