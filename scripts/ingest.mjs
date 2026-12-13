import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { extractText, getDocumentProxy } from "unpdf";

const src = path.join("materials", "original");
const out = path.join("materials", "processed");
const MAX = 900;
const STORAGE_LIMIT = 50 * 1024 * 1024;

const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = process.env;
const sb = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;

const clean = (s) => s.replace(/\0/g, "").toWellFormed();

function split(text) {
  const parts = text.split(/\n{2,}|(?<=[.!?])\s+(?=[A-Z])/).map((p) => clean(p.replace(/\s+/g, " ").trim()));
  const chunks = [];
  let buf = "";
  for (const p of parts) {
    if (!p) continue;
    if (buf && buf.length + p.length > MAX) {
      chunks.push(buf);
      buf = "";
    }
    buf = buf ? `${buf} ${p}` : p;
  }
  if (buf) chunks.push(buf);
  return chunks;
}

async function upload(doc) {
  const { data, error } = await sb
    .from("documents")
    .insert({ name: doc.name, filename: doc.file, hash: doc.hash, pages: doc.pages, review_pages: doc.review })
    .select("id")
    .single();
  if (error) throw error;

  try {
    const rows = doc.chunks.map((c) => ({ id: c.id, document_id: data.id, page: c.page, body: c.text }));
    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await sb.from("document_chunks").insert(rows.slice(i, i + 500));
      if (error) throw error;
    }
  } catch (e) {
    await sb.from("documents").delete().eq("id", data.id);
    throw e;
  }

  if (doc.buf.length > STORAGE_LIMIT) return console.log(`  PDF >50 MB tidak diunggah; dibuka dari materials/original`);
  const storagePath = `${doc.hash}.pdf`;
  const res = await sb.storage.from("materials").upload(storagePath, doc.buf, { contentType: "application/pdf", upsert: true });
  if (res.error) return console.log(`  upload PDF gagal: ${res.error.message}`);
  await sb.from("documents").update({ storage_path: storagePath }).eq("id", data.id);
}

const files = (await readdir(src)).filter((f) => f.toLowerCase().endsWith(".pdf"));
const seen = new Set();
const local = [];

for (const file of files) {
  const buf = await readFile(path.join(src, file));
  const hash = createHash("sha256").update(buf).digest("hex");
  const known = sb ? (await sb.from("documents").select("id").eq("hash", hash).maybeSingle()).data : seen.has(hash);
  if (known) {
    console.log(`lewati (sudah ada): ${file}`);
    continue;
  }
  seen.add(hash);

  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text } = await extractText(pdf, { mergePages: false });
  const name = file.replace(/\.pdf$/i, "");
  const review = [];
  const chunks = [];
  text.forEach((pageText, i) => {
    const page = i + 1;
    if (pageText.trim().length < 20) return review.push(page);
    split(pageText).forEach((t, j) => chunks.push({ id: `${hash.slice(0, 8)}-p${page}-${j}`, doc: name, page, text: t }));
  });
  console.log(`${file}: ${text.length} halaman, ${chunks.length} potongan${review.length ? `, ${review.length} halaman butuh OCR/cek manual` : ""}`);

  if (sb) await upload({ name, file, hash, buf, pages: text.length, review, chunks });
  else local.push(...chunks);
}

if (!sb) {
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, "chunks.json"), JSON.stringify(local));
  console.log(`${local.length} potongan ditulis ke materials/processed/chunks.json`);
}
