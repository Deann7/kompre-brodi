"use client";

import { Bookmark, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useEffect, useState } from "react";
import Reveal from "@/components/Reveal";
import type { Chunk, Doc } from "@/lib/types";

type Mark = { page: number; bookmarked: boolean; note: string };

function PageNote({ mark, onSave }: { mark?: Mark; onSave: (bookmarked: boolean, note: string) => Promise<void> }) {
  const [bookmarked, setBookmarked] = useState(mark?.bookmarked ?? false);
  const [note, setNote] = useState(mark?.note ?? "");
  const [saving, setSaving] = useState(false);

  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="size-4 accent-brand" checked={bookmarked} onChange={(e) => setBookmarked(e.target.checked)} />
        Bookmark halaman ini
      </label>
      <textarea rows={4} maxLength={5000} className="input" placeholder="Catatan untuk halaman ini…" value={note} onChange={(e) => setNote(e.target.value)} />
      <button
        className="btn btn-primary"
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

  if (error && !doc) return <p className="card bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">{error}</p>;
  if (!doc) return <p className="text-sm text-muted">Belum ada materi. Jalankan <code>npm run ingest</code> setelah menaruh PDF di <code>materials/original</code>.</p>;

  const current = marks.find((m) => m.page === page);

  return (
    <div className="space-y-6">
      <Reveal className="max-w-2xl">
        <p className="eyebrow">Materi</p>
        <h1 className="display mt-3 text-4xl sm:text-5xl">Baca, cari, dan catat.</h1>
      </Reveal>

      <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <select className="input !w-auto min-w-0 flex-1" value={doc.id} onChange={(e) => choose(e.target.value)}>
              {docs.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
            <button className="btn size-10 !p-0" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Halaman sebelumnya">
              <ChevronLeft size={16} />
            </button>
            <input
              type="number"
              min={1}
              max={doc.pages}
              className="input !w-20 text-center"
              value={page}
              onChange={(e) => setPage(Math.min(doc.pages, Math.max(1, Number(e.target.value) || 1)))}
            />
            <span className="text-sm text-muted">/ {doc.pages}</span>
            <button className="btn size-10 !p-0" disabled={page >= doc.pages} onClick={() => setPage(page + 1)} aria-label="Halaman berikutnya">
              <ChevronRight size={16} />
            </button>
          </div>
          {doc.review > 0 && <p className="text-xs text-muted">{doc.review} halaman berupa gambar dan tidak ikut terindeks untuk pencarian atau ujian.</p>}
          <iframe key={doc.id} title={doc.name} src={`/api/materials/file?id=${doc.id}#page=${page}`} className="card h-[72vh] w-full" />
        </section>

        <section className="space-y-5">
          {error && <p className="card bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}

          <form onSubmit={find} className="flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input className="input pl-10" placeholder="Cari di semua materi…" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <button className="btn btn-primary" disabled={query.trim().length < 2}>Cari</button>
          </form>

          {results && (
            <ul data-lenis-prevent className="max-h-72 space-y-2 overflow-y-auto text-sm">
              {results.length === 0 && <li className="text-muted">Tidak ada hasil.</li>}
              {results.map((r) => (
                <li key={r.id}>
                  <button className="card w-full p-3 text-left transition-colors hover:border-brand" onClick={() => choose(docs.find((d) => d.name === r.doc)?.id ?? doc.id, r.page)}>
                    <span className="block text-xs font-medium text-brand">{r.doc} · hal. {r.page}</span>
                    <span className="text-muted">{r.text.slice(0, 160)}…</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="card space-y-3 p-4">
            <h2 className="font-semibold">Halaman {page}</h2>
            <PageNote key={`${doc.id}-${page}-${marks.length}`} mark={current} onSave={saveMark} />
          </div>

          <div className="space-y-2">
            <h2 className="font-semibold">Bookmark dan catatan</h2>
            {marks.length === 0 ? (
              <p className="text-sm text-muted">Belum ada.</p>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {marks.map((m) => (
                  <li key={m.page}>
                    <button className="card w-full p-3 text-left transition-colors hover:border-brand" onClick={() => setPage(m.page)}>
                      <span className="flex items-center gap-1.5 font-medium text-brand">
                        {m.bookmarked && <Bookmark size={13} fill="currentColor" />} hal. {m.page}
                      </span>
                      {m.note && <span className="block truncate text-muted">{m.note}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
