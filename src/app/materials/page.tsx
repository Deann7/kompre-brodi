"use client";

import { useEffect, useState } from "react";
import type { Chunk, Doc } from "@/lib/types";

type Mark = { page: number; bookmarked: boolean; note: string };

const field = "rounded-md border border-mint bg-white px-3 py-2 text-sm focus:outline-teal";
const btn = "rounded-md border border-mint bg-white px-3 py-2 text-sm hover:border-teal disabled:opacity-50";

function PageNote({ mark, onSave }: { mark?: Mark; onSave: (bookmarked: boolean, note: string) => Promise<void> }) {
  const [bookmarked, setBookmarked] = useState(mark?.bookmarked ?? false);
  const [note, setNote] = useState(mark?.note ?? "");
  const [saving, setSaving] = useState(false);

  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={bookmarked} onChange={(e) => setBookmarked(e.target.checked)} />
        Bookmark halaman ini
      </label>
      <textarea
        rows={4}
        maxLength={5000}
        className={`${field} w-full`}
        placeholder="Catatan untuk halaman ini…"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <button
        className={btn}
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          await onSave(bookmarked, note);
          setSaving(false);
        }}
      >
        {saving ? "Menyimpan…" : "Simpan"}
      </button>
    </div>
  );
}

export default function MaterialsPage() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [doc, setDoc] = useState<Doc | null>(null);
  const [page, setPage] = useState(1);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Chunk[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/materials")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) return setError(d.error);
        const jump: { documentId: string; page: number } | null = JSON.parse(sessionStorage.getItem("komdef:open") ?? "null");
        sessionStorage.removeItem("komdef:open");
        const target = d.documents.find((x: Doc) => x.id === jump?.documentId) ?? d.documents[0] ?? null;
        setDocs(d.documents);
        setDoc(target);
        if (jump && target) setPage(jump.page);
      });
  }, []);

  useEffect(() => {
    if (!doc) return;
    fetch(`/api/marks?document=${doc.id}`)
      .then((r) => r.json())
      .then((d) => (d.error ? setError(d.error) : setMarks(d.marks)));
  }, [doc]);

  const choose = (id: string, target = 1) => {
    const next = docs.find((d) => d.id === id) ?? null;
    if (next?.id !== doc?.id) setMarks([]);
    setDoc(next);
    setPage(target);
  };

  const find = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/materials/search?q=${encodeURIComponent(query)}`);
    const data = await res.json();
    if (!res.ok) return setError(data.error);
    setError("");
    setResults(data.results);
  };

  const saveMark = async (bookmarked: boolean, note: string) => {
    if (!doc) return;
    const res = await fetch("/api/marks", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ document: doc.id, page, bookmarked, note }),
    });
    if (!res.ok) return setError((await res.json()).error);
    setError("");
    const kept = marks.filter((m) => m.page !== page);
    setMarks(bookmarked || note.trim() ? [...kept, { page, bookmarked, note }].sort((a, b) => a.page - b.page) : kept);
  };

  if (error && !doc) return <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>;
  if (!doc) return <p className="text-sm">Belum ada materi. Jalankan <code>npm run ingest</code> setelah menaruh PDF di <code>materials/original</code>.</p>;

  const current = marks.find((m) => m.page === page);

  return (
    <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <select className={field} value={doc.id} onChange={(e) => choose(e.target.value)}>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <button className={btn} disabled={page <= 1} onClick={() => setPage(page - 1)}>‹</button>
          <input
            type="number"
            min={1}
            max={doc.pages}
            className={`${field} w-24`}
            value={page}
            onChange={(e) => setPage(Math.min(doc.pages, Math.max(1, Number(e.target.value) || 1)))}
          />
          <span className="text-sm text-forest/70">/ {doc.pages}</span>
          <button className={btn} disabled={page >= doc.pages} onClick={() => setPage(page + 1)}>›</button>
        </div>
        {doc.review > 0 && (
          <p className="text-xs text-forest/70">{doc.review} halaman berupa gambar dan tidak ikut terindeks untuk pencarian atau ujian.</p>
        )}
        <iframe key={doc.id} title={doc.name} src={`/api/materials/file?id=${doc.id}#page=${page}`} className="h-[70vh] w-full rounded-lg border border-sage bg-white" />
      </section>

      <section className="space-y-5">
        {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>}

        <form onSubmit={find} className="flex gap-2">
          <input className={`${field} flex-1`} placeholder="Cari di semua materi…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button className={btn} disabled={query.trim().length < 2}>Cari</button>
        </form>

        {results && (
          <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
            {results.length === 0 && <li className="text-forest/70">Tidak ada hasil.</li>}
            {results.map((r) => (
              <li key={r.id}>
                <button
                  className="w-full rounded-md border border-sage bg-white p-2 text-left hover:border-teal"
                  onClick={() => choose(docs.find((d) => d.name === r.doc)?.id ?? doc.id, r.page)}
                >
                  <span className="block text-xs font-medium text-teal">{r.doc} · hal. {r.page}</span>
                  {r.text.slice(0, 160)}…
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="space-y-2 rounded-lg border border-sage bg-white p-3">
          <h2 className="font-semibold">Halaman {page}</h2>
          <PageNote key={`${doc.id}-${page}-${marks.length}`} mark={current} onSave={saveMark} />
        </div>

        <div className="space-y-2">
          <h2 className="font-semibold">Bookmark dan catatan</h2>
          {marks.length === 0 ? (
            <p className="text-sm text-forest/70">Belum ada.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {marks.map((m) => (
                <li key={m.page}>
                  <button className="w-full rounded-md border border-sage bg-white p-2 text-left hover:border-teal" onClick={() => setPage(m.page)}>
                    <span className="font-medium text-teal">{m.bookmarked ? "★ " : ""}hal. {m.page}</span>
                    {m.note && <span className="block truncate text-forest/80">{m.note}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
