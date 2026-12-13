import { toResponse } from "@/lib/api";
import { db, must } from "@/lib/supabase";
import type { CaseItem } from "@/lib/types";

type Row = {
  id: string;
  number: number;
  title: string;
  category: string;
  surgical: boolean;
  auto_category: boolean;
  page_start: number;
  page_end: number;
  document_id: string;
  documents: { name: string };
};

export async function GET() {
  try {
    const rows = must<unknown>(
      await db()
        .from("cases")
        .select("id,number,title,category,surgical,auto_category,page_start,page_end,document_id,documents(name)")
        .order("number"),
    ) as Row[];
    const cases: CaseItem[] = rows.map((r) => ({
      id: r.id,
      number: r.number,
      title: r.title,
      category: r.category,
      surgical: r.surgical,
      auto: r.auto_category,
      pageStart: r.page_start,
      pageEnd: r.page_end,
      documentId: r.document_id,
      doc: r.documents.name,
    }));
    return Response.json({ cases });
  } catch (e) {
    return toResponse(e);
  }
}
