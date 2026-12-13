import { readFile } from "node:fs/promises";
import path from "node:path";
import { ApiError } from "./api";
import { db, dbEnabled, must } from "./supabase";
import type { Chunk, Doc, ExamConfig } from "./types";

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

async function searchDb(query: string, source: string, k: number, range?: [number, number]): Promise<Chunk[]> {
  const terms = unique(query).slice(0, 12);
  if (!terms.length) return [];
  const rows = must<Row[]>(
    await db().rpc("search_chunks", {
      p_q: terms.join(" | "),
      p_doc: source === "all" ? null : source,
      p_k: k,
      ...(range && { p_from: range[0], p_to: range[1] }),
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

async function searchCase(caseId: string, query: string, k: number): Promise<Chunk[]> {
  const row = must<{ document_id: string; page_start: number; page_end: number; documents: { name: string } } | null>(
    await db().from("cases").select("document_id,page_start,page_end,documents(name)").eq("id", caseId).maybeSingle(),
  );
  if (!row) throw new ApiError(404, "Kasus tidak ditemukan. Jalankan ulang npm run cases.");

  const [intro, hits] = await Promise.all([
    db()
      .from("document_chunks")
      .select("id,page,body")
      .eq("document_id", row.document_id)
      .eq("page", row.page_start)
      .order("id")
      .limit(3),
    searchDb(query, row.documents.name, k, [row.page_start, row.page_end]),
  ]);
  const opening = must<{ id: string; page: number; body: string }[]>(intro).map((r) => ({
    id: r.id,
    doc: row.documents.name,
    page: r.page,
    text: r.body,
  }));
  const seen = new Set(opening.map((c) => c.id));
  return [...opening, ...hits.filter((c) => !seen.has(c.id))];
}

export const retrieve = (config: ExamConfig, query: string, k = 5) =>
  config.caseId ? searchCase(config.caseId, query, k) : search(query, config.source, k);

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
