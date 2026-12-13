import { toResponse } from "@/lib/api";
import { summarize, type Row } from "@/lib/progress";
import { db, must } from "@/lib/supabase";

export async function GET() {
  try {
    const rows = must<Row[]>(
      await db()
        .from("exam_sessions")
        .select("topic,overall,created_at,evaluation")
        .order("created_at", { ascending: false })
        .limit(200),
    );
    return Response.json(summarize(rows));
  } catch (e) {
    return toResponse(e);
  }
}
