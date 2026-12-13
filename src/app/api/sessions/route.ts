import { ApiError, query, throttle, toResponse } from "@/lib/api";
import { sessionSchema } from "@/lib/schemas";
import { db, must } from "@/lib/supabase";

export async function GET(req: Request) {
  try {
    const id = query(req).get("id");
    if (id) {
      const row = must(await db().from("exam_sessions").select("id,config,messages,evaluation,created_at").eq("id", id).maybeSingle());
      if (!row) throw new ApiError(404, "Sesi tidak ditemukan.");
      return Response.json(row);
    }
    const rows = must(
      await db().from("exam_sessions").select("id,topic,overall,created_at").order("created_at", { ascending: false }).limit(50),
    );
    return Response.json({ sessions: rows });
  } catch (e) {
    return toResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    throttle(req, 20);
    const parsed = sessionSchema.safeParse(await req.json());
    if (!parsed.success) throw new ApiError(400, "Permintaan tidak valid.");
    const { id, config, messages, evaluation } = parsed.data;
    must(
      await db()
        .from("exam_sessions")
        .upsert({ id, topic: config.topic, source: config.source, overall: evaluation.overall, config, messages, evaluation }),
    );
    return Response.json({ id });
  } catch (e) {
    return toResponse(e);
  }
}

export async function DELETE(req: Request) {
  try {
    const id = query(req).get("id");
    if (!id) throw new ApiError(400, "ID diperlukan.");
    must(await db().from("exam_sessions").delete().eq("id", id));
    return Response.json({ ok: true });
  } catch (e) {
    return toResponse(e);
  }
}
