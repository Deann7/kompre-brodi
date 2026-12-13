import { readFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "./api";
import { db, dbEnabled, must } from "./supabase";
import type { Chunk, Doc } from "./types";

const file = path.join(process.cwd(), "materials", "processed", "chunks.json");
let cache: Chunk[] | null = null;

type Row = { chunk_id: string; doc_name: string; chunk_page: number; chunk_body: string };

async function loadChunks(): Promise<Chunk[]> {
  if (cache) return cache;
  try {
    const data: Chunk[] = JSON.parse(await readFile(file, "utf8"));
    if (data.length) cache = data;
    return data;
  } catch {
    return [];
  }
}

const tokenize = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((t) => t.length > 2);
const unique = (s: string) => [...new Set(tokenize(s))];

async function searchDb(query: string, source: string, k: number): Promise<Chunk[]> {
  const terms = unique(query).slice(0, 12);
  if (!terms.length) return [];
  const rows = must<Row[]>(
    await db().rpc("search_chunks", {
      p_q: terms.join(" | "),
      p_doc: source === "all" ? null : source,
      p_k: k,
    }),
  );
  return rows.map((r) => ({ id: r.chunk_id, doc: r.doc_name, page: r.chunk_page, text: r.chunk_body }));
}

async function searchLocal(query: string, source: string, k: number): Promise<Chunk[]> {
  const all = await loadChunks();
  const pool = source !== "all" ? all.filter((c) => c.doc === source) : all;
  const terms = unique(query);
  if (!pool.length || !terms.length) return pool.slice(0, k);

  const docs = pool.map((c) => tokenize(c.text));
  const avg = docs.reduce((n, d) => n + d.length, 0) / docs.length;
  const df = new Map(terms.map((t) => [t, docs.filter((d) => d.includes(t)).length]));

  return pool
    .map((chunk, i) => {
      const d = docs[i];
      let score = 0;
      for (const t of terms) {
        const f = d.filter((x) => x === t).length;
        if (!f) continue;
        const n = df.get(t) ?? 0;
        const idf = Math.log(1 + (pool.length - n + 0.5) / (n + 0.5));
        score += (idf * f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (d.length / avg)));
      }
      return { chunk, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((r) => r.chunk);
}

export const search = (query: string, source: string, k = 5) =>
  dbEnabled() ? searchDb(query, source, k) : searchLocal(query, source, k);

export type CaseFile = { title: string; category: string; doc: string; text: string };

export async function caseFile(caseId: string): Promise<CaseFile> {
  const row = must<{
    title: string;
    category: string;
    document_id: string;
    page_start: number;
    page_end: number;
    documents: { name: string };
  } | null>(
    await db()
      .from("cases")
      .select("title,category,document_id,page_start,page_end,documents(name)")
      .eq("id", caseId)
      .maybeSingle(),
  );
  if (!row) throw new ApiError(404, "Kasus tidak ditemukan. Jalankan ulang npm run cases.");

  const rows = must<{ id: string; page: number; body: string }[]>(
    await db()
      .from("document_chunks")
      .select("id,page,body")
      .eq("document_id", row.document_id)
      .gte("page", row.page_start)
      .lte("page", row.page_end)
      .limit(500),
  );
  const part = (id: string) => Number(id.split("-").pop());
  const text = rows
    .sort((a, b) => a.page - b.page || part(a.id) - part(b.id))
    .map((r) => `[hal.${r.page}] ${r.body}`)
    .join("\n");
  return { title: row.title, category: row.category, doc: row.documents.name, text };
}

export async function listDocs(): Promise<Doc[]> {
  if (dbEnabled()) {
    const rows = must<{ id: string; name: string; pages: number; review_pages: number[] }[]>(
      await db().from("documents").select("id,name,pages,review_pages").order("name"),
    );
    return rows.map((d) => ({ id: d.id, name: d.name, pages: d.pages, review: d.review_pages.length }));
  }
  const pages = new Map<string, number>();
  for (const c of await loadChunks()) pages.set(c.doc, Math.max(pages.get(c.doc) ?? 0, c.page));
  return [...pages].map(([name, n]) => ({ id: name, name, pages: n, review: 0 }));
}

export const formatSources = (chunks: Chunk[]) =>
  chunks.map((c) => `[${c.doc} hal.${c.page}] ${c.text}`).join("\n\n");
