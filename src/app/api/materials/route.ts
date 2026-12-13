import { toResponse } from "@/lib/api";
import { listDocs } from "@/lib/retrieval";

export async function GET() {
  try {
    return Response.json({ documents: await listDocs() });
  } catch (e) {
    return toResponse(e);
  }
}
