"use client";

import { ArrowRight, BookOpen, Scissors, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ExamFields from "@/components/ExamFields";
import Reveal from "@/components/Reveal";
import { save } from "@/hooks/useStorage";
import { DEFAULT_CONFIG, type CaseItem, type ExamConfig } from "@/lib/types";

const NAMES: Record<string, string> = {
  Obgyn: "Obstetri-Ginekologi",
  MSK: "Muskuloskeletal",
  IGD: "Gawat darurat (IGD)",
};
const SURGERY = "__bedah";

const name = (category: string) => NAMES[category] ?? category;

export default function CasesPage() {
  const router = useRouter();
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<CaseItem | null>(null);
  const [config, setConfig] = useState<ExamConfig>({ ...DEFAULT_CONFIG, minutes: 20 });

  useEffect(() => {
    fetch("/api/cases")
      .then((r) => r.json())
      .then((d) => (d.error ? setError(d.error) : setCases(d.cases)))
      .finally(() => setLoaded(true));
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
    (c) => (filter === "all" || (filter === SURGERY ? c.surgical : c.category === filter)) && (!query || c.title.toLowerCase().includes(query)),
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

  const chips: [string, string][] = [
    ["all", `Semua ${cases.length}`],
    [SURGERY, `Bedah ${surgical}`],
    ...categories.map((c): [string, string] => [c, `${name(c)} ${counts.get(c)}`]),
  ];

  return (
    <div className="space-y-8">
      <Reveal className="max-w-2xl">
        <p className="eyebrow">Ujian kasus</p>
        <h1 className="display mt-3 text-4xl sm:text-5xl">Pilih kasus dari materi Anda.</h1>
        <p className="mt-3 text-muted">
          Penguji membacakan pemicu, lalu Anda menggali anamnesis, meminta pemeriksaan, dan menentukan diagnosis serta tatalaksana. Data pasien diberikan dari PDF saat Anda memintanya.
        </p>
      </Reveal>

      {error && <p className="card bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {loaded && !error && cases.length === 0 && (
        <p className="text-sm text-muted">Belum ada kasus. Jalankan <code>npm run cases</code> setelah ingest materi.</p>
      )}

      {cases.length > 0 && (
        <>
          <div className="sticky top-16 z-30 -mx-4 space-y-3 border-b border-line bg-canvas/85 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6">
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
              <input className="input pl-10" placeholder="Cari judul kasus…" value={text} onChange={(e) => setText(e.target.value)} />
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1" data-lenis-prevent-wheel>
              {chips.map(([key, title]) => (
                <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)} className="chip shrink-0">
                  {key === SURGERY && <Scissors size={13} />}
                  {title}
                </button>
              ))}
            </div>
          </div>

          {groups.length === 0 && <p className="text-sm text-muted">Tidak ada kasus yang cocok.</p>}

          {groups.map(({ category, items }) => (
            <section key={category} className="space-y-3">
              <Reveal>
                <h2 className="display text-3xl">
                  {name(category)} <span className="text-xl text-muted">{items.length}</span>
                </h2>
              </Reveal>
              <ul className="grid gap-3 md:grid-cols-2">
                {items.map((c, i) => (
                  <Reveal key={c.id} delay={(i % 2) * 0.05}>
                    <li className="card flex h-full flex-col gap-3 p-5 transition-colors hover:border-brand">
                      <div className="flex items-center gap-2 text-xs text-muted">
                        <span className="rounded-full bg-soft px-2 py-0.5 font-medium text-brand">#{c.number}</span>
                        {c.surgical && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-soft px-2 py-0.5 font-medium text-ink">
                            <Scissors size={11} /> Bedah
                          </span>
                        )}
                        {c.auto && <span>kategori otomatis</span>}
                      </div>
                      <h3 className="flex-1 font-medium leading-snug">{c.title}</h3>
                      <p className="text-xs text-muted">{c.doc} · hal. {c.pageStart}–{c.pageEnd}</p>
                      <div className="flex gap-2">
                        <button className="btn" onClick={() => open(c)}>
                          <BookOpen size={15} /> Materi
                        </button>
                        <button className="btn btn-primary flex-1" onClick={() => setPicked(c)}>
                          Ujikan <ArrowRight size={15} />
                        </button>
                      </div>
                    </li>
                  </Reveal>
                ))}
              </ul>
            </section>
          ))}
          <p className="text-xs text-muted">
            Kategori Bahan Belajar Kompre diambil dari header materi. Kategori KOMPILASI BANIFIDI dan penanda Bedah ditentukan otomatis dari isi kasus dan bisa meleset.
          </p>
        </>
      )}

      <AnimatePresence>
        {picked && (
          <motion.div
            className="fixed inset-0 z-50 grid place-items-end bg-ink/40 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPicked(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Mulai ujian kasus"
              data-lenis-prevent
              className="card max-h-[92dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-b-none p-6 sm:rounded-b-2xl"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", bounce: 0.15, duration: 0.45 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">Kasus #{picked.number}</p>
                  <h2 className="display mt-1 text-2xl leading-tight">{picked.title}</h2>
                </div>
                <button className="btn size-9 shrink-0 !p-0" onClick={() => setPicked(null)} aria-label="Tutup">
                  <X size={16} />
                </button>
              </div>
              <p className="rounded-xl bg-soft p-3 text-sm text-muted">
                Penguji membacakan pemicu. Anda bertanya dan meminta pemeriksaan; penguji menjawab dengan data dari materi.
              </p>
              <ExamFields config={config} set={set} caseMode />
              <button className="btn btn-primary w-full py-3" onClick={start}>
                Mulai ujian kasus <ArrowRight size={16} />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
