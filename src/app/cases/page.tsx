"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ExamFields from "@/components/ExamFields";
import { save } from "@/hooks/useStorage";
import { DEFAULT_CONFIG, type CaseItem, type ExamConfig } from "@/lib/types";

const NAMES: Record<string, string> = {
  Obgyn: "Obstetri-Ginekologi",
  MSK: "Muskuloskeletal",
  IGD: "Gawat darurat (IGD)",
};
const SURGERY = "__bedah";
const btn = "rounded-md border border-mint bg-white px-3 py-1.5 text-sm hover:border-teal";

const name = (category: string) => NAMES[category] ?? category;

export default function CasesPage() {
  const router = useRouter();
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<CaseItem | null>(null);
  const [config, setConfig] = useState<ExamConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    fetch("/api/cases")
      .then((r) => r.json())
      .then((d) => (d.error ? setError(d.error) : setCases(d.cases)));
  }, []);

  const set = <K extends keyof ExamConfig>(k: K, v: ExamConfig[K]) => setConfig((c) => ({ ...c, [k]: v }));

  const counts = new Map<string, number>();
  for (const c of cases) counts.set(c.category, (counts.get(c.category) ?? 0) + 1);
  const categories = [...counts.keys()].sort(
    (a, b) => Number(b === "Anak") - Number(a === "Anak") || Number(a === "Lainnya") - Number(b === "Lainnya") || counts.get(b)! - counts.get(a)!,
  );
  const surgical = cases.filter((c) => c.surgical).length;

  const query = text.trim().toLowerCase();
  const visible = cases.filter(
    (c) =>
      (filter === "all" || (filter === SURGERY ? c.surgical : c.category === filter)) &&
      (!query || c.title.toLowerCase().includes(query)),
  );
  const groups = categories.map((category) => ({ category, items: visible.filter((c) => c.category === category) })).filter((g) => g.items.length);

  const start = () => {
    if (!picked) return;
    save("komdef:config", { ...config, topic: picked.title, source: picked.doc, caseId: picked.id }, "session");
    router.push("/exam");
  };

  const open = (c: CaseItem) => {
    save("komdef:open", { documentId: c.documentId, page: c.pageStart }, "session");
    router.push("/materials");
  };

  if (error) return <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>;
  if (!cases.length) return <p className="text-sm">Belum ada kasus. Jalankan <code>npm run cases</code> setelah ingest materi.</p>;

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold">Kasus dari materi</h1>

      {picked && (
        <div className="space-y-3 rounded-lg border border-teal bg-white p-4">
          <p className="font-medium">
            #{picked.number} · {picked.title}
          </p>
          <ExamFields config={config} set={set} />
          <div className="flex gap-2">
            <button className="rounded-md bg-teal px-4 py-2 text-sm font-medium text-white hover:bg-forest" onClick={start}>
              Mulai ujian kasus ini
            </button>
            <button className={btn} onClick={() => setPicked(null)}>Batal</button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <input
          className="w-full rounded-md border border-mint bg-white px-3 py-2 text-sm focus:outline-teal"
          placeholder="Cari judul kasus…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          {[
            ["all", `Semua (${cases.length})`],
            [SURGERY, `Bedah (${surgical})`],
            ...categories.map((c) => [c, `${name(c)} (${counts.get(c)})`]),
          ].map(([key, title]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-full border px-3 py-1 text-sm ${filter === key ? "border-teal bg-teal text-white" : "border-mint bg-white hover:border-teal"}`}
            >
              {title}
            </button>
          ))}
        </div>
        <p className="text-xs text-forest/70">
          Kategori Materi 1 diambil dari header materi. Kategori KOMPILASI BANIFIDI dan penanda Bedah ditentukan otomatis dari isi kasus.
        </p>
      </div>

      {groups.length === 0 && <p className="text-sm text-forest/70">Tidak ada kasus yang cocok.</p>}

      {groups.map(({ category, items }) => (
        <section key={category} className="space-y-2">
          <h2 className="font-semibold">
            {name(category)} <span className="font-normal text-forest/60">({items.length})</span>
          </h2>
          <ul className="space-y-2">
            {items.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 rounded-md border border-sage bg-white p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium">
                    #{c.number} · {c.title}
                  </p>
                  <p className="text-forest/70">
                    {c.doc} · hal. {c.pageStart}–{c.pageEnd}
                    {c.surgical && <span className="ml-2 rounded bg-sage px-1.5 py-0.5 text-xs text-forest">Bedah</span>}
                    {c.auto && <span className="ml-2 text-xs">kategori otomatis</span>}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button className={btn} onClick={() => open(c)}>Materi</button>
                  <button
                    className="rounded-md bg-teal px-3 py-1.5 text-sm text-white hover:bg-forest"
                    onClick={() => {
                      setPicked(c);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    Ujikan
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
