import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key, GEMINI_API_KEY } = process.env;
const dry = process.argv.includes("--dry");

if (!url || !key) {
  console.log("Supabase belum diatur; indeks kasus dilewati.");
  process.exit(0);
}

const sb = createClient(url, key, { auth: { persistSession: false } });
const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } }) : null;
const model = process.env.GEMINI_TURN_MODEL || process.env.GEMINI_TEXT_MODEL || "gemini-flash-lite-latest";

const HEADER = /Kompre FKUI\s*·\s*(.+?)\s*·\s*C(\d+)\s+(.+?)\s+Bahan belajar pribadi/;
const TITLE = /Kasus\s+(\d+)\s*[—–-]\s*(.+?)\s+Bahan belajar ujian komprehensif lisan/;
const LABEL = /FKUI\s*[—–-]\s*(Sistem .+?)(?=\s+Sistem\b|\s+Hal\.|\s+Sumber soal|$)/;

const tidy = (s) => s.replace(/\s+-\s+/g, "-").replace(/\s+/g, " ").trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shorten = (s, n) => (s.length <= n ? s : `${s.slice(0, n).replace(/\s+\S*$/, "")}…`);

async function loadChunks(documentId) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb
      .from("document_chunks")
      .select("id,page,body")
      .eq("document_id", documentId)
      .order("page")
      .order("id")
      .range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

function headerCases(rows) {
  const found = new Map();
  for (const r of rows) {
    const h = r.body.match(HEADER);
    if (!h) continue;
    const number = Number(h[2]);
    const c = found.get(number) ?? { number, category: h[1].trim(), title: tidy(h[3]), label: "", start: r.page };
    c.start = Math.min(c.start, r.page);
    found.set(number, c);
  }
  for (const r of rows) {
    const t = r.body.match(TITLE);
    const c = t && found.get(Number(t[1]));
    if (!c) continue;
    c.title = tidy(t[2]);
    c.label ||= tidy(r.body.match(LABEL)?.[1] ?? "");
  }
  return [...found.values()];
}

function vignetteCases(rows) {
  const seen = new Set();
  const out = [];
  for (const r of rows) {
    if (!/^Kasus\b/.test(r.body) || /\b(ver\.|versi|oleh)\b/i.test(r.body.slice(0, 60))) continue;
    const vignette = tidy(r.body.replace(/^Kasus\s*[•:-]?\s*/, "").replace(/^\([^)]*\)\s*/, ""));
    const dedupe = vignette.slice(0, 60).toLowerCase();
    if (vignette.length < 60 || seen.has(dedupe)) continue;
    seen.add(dedupe);
    out.push({ start: r.page, vignette });
  }
  return out.map((c, i) => ({ ...c, number: i + 1, title: shorten(c.vignette, 100), label: "", category: "" }));
}

const schema = z.object({ items: z.array(z.object({ id: z.string(), category: z.string(), surgical: z.boolean() })) });

async function classify(items, categories) {
  if (!ai || !items.length) return new Map();
  const system = `Anda mengindeks kasus ujian kedokteran. Untuk setiap item tentukan:
- category: salah satu dari [${categories.join(", ")}], atau "Lainnya" bila tidak ada yang cocok. Bila pasien adalah bayi atau anak (di bawah 18 tahun), category harus "Anak" apa pun organ yang terlibat.
- surgical: true bila diagnosis atau tatalaksana utamanya melibatkan tindakan atau rujukan bedah/operasi (bedah umum, digestif, anak, plastik, onkologi, urologi, ortopedi, obstetri operatif, trauma, luka bakar, operasi mata atau THT); selain itu false.
Gunakan hanya informasi pada data. Kembalikan semua id.`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: JSON.stringify(items),
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(schema),
          temperature: 0,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      return new Map(schema.parse(JSON.parse(res.text)).items.map((i) => [i.id, i]));
    } catch (e) {
      if (attempt === 2) console.log(`  klasifikasi AI gagal: ${String(e.message).slice(0, 120)}`);
      else await sleep(1500 * (attempt + 1));
    }
  }
  return new Map();
}

const { data: docs, error } = await sb.from("documents").select("id,name").order("name");
if (error) throw error;

const loaded = [];
for (const doc of docs) {
  const rows = await loadChunks(doc.id);
  const withHeader = headerCases(rows);
  const mode = withHeader.length >= 5 ? "header" : "vignette";
  const cases = mode === "header" ? withHeader : vignetteCases(rows);
  loaded.push({ doc, rows, mode, cases: cases.sort((a, b) => a.start - b.start) });
}

const categories = [...new Set(loaded.flatMap((l) => (l.mode === "header" ? l.cases.map((c) => c.category) : [])))].sort();

for (const { doc, rows, mode, cases } of loaded) {
  if (!cases.length) {
    console.log(`${doc.name}: tidak ada kasus terdeteksi`);
    continue;
  }
  const lastPage = Math.max(...rows.map((r) => r.page));
  const items = cases.map((c, i) => {
    const end = (cases[i + 1]?.start ?? lastPage + 1) - 1;
    const diagnosis = rows.find((r) => r.page >= c.start && r.page <= end && /Diagnosis/i.test(r.body))?.body.match(/Diagnosis[^•]{0,160}/i)?.[0] ?? "";
    return { id: String(c.number), title: c.title, info: mode === "header" ? c.label : `${c.vignette.slice(0, 350)} ${diagnosis}` };
  });
  const ai = await classify(items, categories);

  const records = cases.map((c, i) => {
    const verdict = ai.get(String(c.number));
    const category = mode === "header" ? c.category : categories.includes(verdict?.category) ? verdict.category : "Lainnya";
    return {
      document_id: doc.id,
      number: c.number,
      title: c.title,
      category,
      surgical: /bedah/i.test(c.label) || Boolean(verdict?.surgical),
      auto_category: mode !== "header",
      page_start: c.start,
      page_end: (cases[i + 1]?.start ?? lastPage + 1) - 1,
    };
  });

  const counts = records.reduce((m, r) => m.set(r.category, (m.get(r.category) ?? 0) + 1), new Map());
  console.log(`${doc.name}: ${records.length} kasus (${mode}), bedah: ${records.filter((r) => r.surgical).length}${ai.size ? "" : ", tanpa klasifikasi AI"}`);
  console.log(`  ${[...counts].map(([k, v]) => `${k} ${v}`).join(" | ")}`);

  if (dry) {
    for (const r of records) console.log(`  #${r.number} [${r.category}${r.surgical ? " +Bedah" : ""}] hal.${r.page_start}-${r.page_end} ${r.title}`);
    continue;
  }
  const up = await sb.from("cases").upsert(records, { onConflict: "document_id,number" });
  if (up.error) throw up.error;
  const stale = await sb.from("cases").delete().eq("document_id", doc.id).not("number", "in", `(${records.map((r) => r.number).join(",")})`);
  if (stale.error) throw stale.error;
}
