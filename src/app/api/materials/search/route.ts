import { ApiError, query, throttle, toResponse } from "@/lib/api";
import { search } from "@/lib/retrieval";

export async function GET(req: Request) {
  try {
    throttle(req, 60);
    const q = query(req);
    const text = (q.get("q") ?? "").slice(0, 200);
    if (text.trim().length < 2) throw new ApiError(400, "Kata kunci terlalu pendek.");
    return Response.json({ results: await search(text, q.get("doc") || "all", 10) });
  } catch (e) {
    return toResponse(e);
  }
}
