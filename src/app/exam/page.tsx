"use client";

import { Check, Mic, Pause, Play, Send, Square, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import Avatar, { type AvatarState } from "@/components/Avatar";
import { useDictation } from "@/hooks/useDictation";
import { save, useStored } from "@/hooks/useStorage";
import { STAGES, type Stage } from "@/lib/schemas";
import { EXAMINERS, STAGE_LABEL, type ExamConfig, type Msg } from "@/lib/types";

type Phase = "thinking" | "listening" | "idle" | "paused" | "error";

const STEPS = STAGES.filter((s) => s !== "pemicu" && s !== "selesai");

const statusText: Record<Phase, string> = {
  thinking: "Berpikir",
  listening: "Mendengarkan",
  idle: "Menunggu jawaban",
  paused: "Dijeda",
  error: "Terjadi kesalahan",
};

const SILENCE_KEY = "komdef:silence";
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const loadSilence = () => Number(localStorage.getItem(SILENCE_KEY)) || 2500;

export default function ExamPage() {
  const config = useStored<ExamConfig>("komdef:config", "session");

  if (!config) {
    return (
      <div className="card mx-auto max-w-md space-y-3 p-6 text-center">
        <p className="text-sm text-muted">Konfigurasi ujian tidak ditemukan.</p>
        <Link href="/cases" className="btn btn-primary">Pilih kasus</Link>
      </div>
    );
  }

  return <Room config={config} />;
}

function Dots() {
  return (
    <span className="inline-flex gap-1" aria-label="Penguji sedang mengetik">
      {[0, 1, 2].map((i) => (
        <span key={i} className="size-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 0.15}s` }} />
      ))}
    </span>
  );
}

function Room({ config }: { config: ExamConfig }) {
  const router = useRouter();
  const dictation = useDictation();
  const examiner = EXAMINERS[config.examiner];
  const caseMode = Boolean(config.caseId);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [phase, setPhase] = useState<Phase>("thinking");
  const [stage, setStage] = useState<Stage>("pemicu");
  const [error, setError] = useState("");
  const [left, setLeft] = useState(config.minutes * 60);
  const [closing, setClosing] = useState(false);
  const [avatarOn, setAvatarOn] = useState(true);
  const [input, setInput] = useState("");
  const [silenceMs, setSilenceMs] = useState(loadSilence);

  const log = useRef<Msg[]>([]);
  const list = useRef<HTMLUListElement>(null);
  const abort = useRef<AbortController | null>(null);
  const remaining = useRef(config.minutes * 60);
  const flags = useRef({ paused: false, ended: false, busy: false });

  const append = (m: Msg) => {
    log.current = [...log.current, m];
    setMessages(log.current);
  };

  const finish = () => {
    if (flags.current.ended) return;
    flags.current.ended = true;
    dictation.stop();
    abort.current?.abort();
    save("komdef:last", { id: crypto.randomUUID(), date: new Date().toISOString(), config, messages: log.current }, "session");
    router.push("/results");
  };

  const turn = async () => {
    const f = flags.current;
    if (f.busy || f.ended) return;
    f.busy = true;
    const ctl = new AbortController();
    abort.current = ctl;
    setPhase("thinking");
    setError("");
    try {
      const res = await fetch("/api/exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config, messages: log.current }),
        signal: ctl.signal,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Gagal menghubungi server.");
      if (ctl.signal.aborted || f.ended) return;
      append({ role: "examiner", text: data.text, stage: data.stage });
      if (data.stage) setStage(data.stage);
      setClosing(Boolean(data.done));
      setPhase("idle");
    } catch (e) {
      if (ctl.signal.aborted) return;
      setError(e instanceof Error ? e.message : "Gagal menghubungi server.");
      setPhase("error");
    } finally {
      if (abort.current === ctl) f.busy = false;
    }
  };

  const submit = (text: string) => {
    const t = text.trim();
    if (!t || closing || flags.current.busy || flags.current.ended) return;
    dictation.stop();
    append({ role: "student", text: t });
    setInput("");
    void turn();
  };

  const dictate = () => {
    if (phase === "listening") return dictation.finish();
    const prefix = input.trim() ? `${input.trim()} ` : "";
    setError("");
    setPhase("listening");
    dictation.start(
      {
        onText: (text) => setInput(prefix + text),
        onDone: (text) => {
          setInput((prefix + text).trimEnd());
          setPhase("idle");
        },
        onError: (code) => {
          setPhase("idle");
          setError(
            code === "not-allowed" || code === "service-not-allowed"
              ? "Izin mikrofon ditolak. Izinkan mikrofon di pengaturan browser atau ketik jawaban Anda."
              : `Dikte suara gagal (${code}). Ketik jawaban Anda.`,
          );
        },
      },
      silenceMs,
    );
  };

  const togglePause = () => {
    const f = flags.current;
    if (f.paused) {
      f.paused = false;
      if (log.current.at(-1)?.role !== "examiner") void turn();
      else setPhase("idle");
      return;
    }
    f.paused = true;
    dictation.stop();
    abort.current?.abort();
    f.busy = false;
    setPhase("paused");
  };

  const changeSilence = (ms: number) => {
    setSilenceMs(ms);
    localStorage.setItem(SILENCE_KEY, String(ms));
  };

  const start = useEffectEvent(() => void turn());

  const tick = useEffectEvent(() => {
    const f = flags.current;
    if (f.paused || f.ended) return;
    remaining.current -= 1;
    setLeft(remaining.current);
    if (remaining.current <= 0) finish();
  });

  const { stop } = dictation;
  useEffect(() => {
    const first = setTimeout(() => start(), 0);
    const id = setInterval(() => tick(), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
      abort.current?.abort();
      stop();
    };
  }, [stop]);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, phase]);

  const answered = messages.filter((m) => m.role === "student").length;
  const stepIndex = STEPS.indexOf(stage as (typeof STEPS)[number]);
  const progress = caseMode ? (stage === "selesai" ? 1 : Math.max(stepIndex, 0) / STEPS.length) : Math.min(answered / config.questions, 1);
  const canType = (phase === "idle" || phase === "listening" || phase === "error") && !closing;

  return (
    <div className="grid gap-5 lg:h-[calc(100dvh-10rem)] lg:grid-cols-[340px_1fr]">
      <aside className="flex min-h-0 flex-col gap-4">
        <div className="card overflow-hidden">
          {avatarOn && <Avatar id={config.examiner} state={phase as AvatarState} className="aspect-[16/10] w-full lg:aspect-[3/4]" priority />}
          <div className="space-y-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{examiner.name}</p>
                <p className="flex items-center gap-2 text-sm text-muted" aria-live="polite">
                  <span className={`size-2 rounded-full ${phase === "error" ? "bg-red-500" : phase === "paused" ? "bg-amber-500" : "animate-pulse bg-brand"}`} />
                  {statusText[phase]}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-xl tabular-nums">{clock(left)}</p>
                <p className="text-xs text-muted">{caseMode ? STAGE_LABEL[stage] : `Jawaban ${answered}/${config.questions}`}</p>
              </div>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-soft">
              <motion.div className="h-full rounded-full bg-brand" animate={{ width: `${progress * 100}%` }} transition={{ duration: 0.6, ease: "easeOut" }} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={togglePause} disabled={closing}>
            {phase === "paused" ? <Play size={15} /> : <Pause size={15} />}
            {phase === "paused" ? "Lanjut" : "Jeda"}
          </button>
          <button className="btn" onClick={() => setAvatarOn((v) => !v)}>
            {avatarOn ? "Sembunyikan karakter" : "Tampilkan karakter"}
          </button>
          <button className="btn border-transparent bg-ink text-canvas hover:border-transparent hover:opacity-90" onClick={finish}>
            <X size={15} /> Akhiri
          </button>
        </div>

        <details className="card p-3 text-sm">
          <summary className="cursor-pointer font-medium">Pengaturan dikte</summary>
          <label className="mt-3 block space-y-1 text-muted">
            Berhenti otomatis setelah diam {(silenceMs / 1000).toFixed(1)} dtk
            <input type="range" min={1000} max={6000} step={500} className="w-full accent-brand" value={silenceMs} onChange={(e) => changeSilence(Number(e.target.value))} />
          </label>
        </details>
      </aside>

      <section className="card flex min-h-[32rem] min-w-0 flex-col overflow-hidden lg:min-h-0">
        <header className="space-y-3 border-b border-line p-4">
          <p className="truncate text-sm font-medium">{config.topic}</p>
          {caseMode && (
            <ol className="flex gap-1.5 overflow-x-auto pb-0.5" aria-label="Tahapan ujian">
              {STEPS.map((s, i) => {
                const done = stage === "selesai" || i < stepIndex;
                const current = i === stepIndex;
                return (
                  <li
                    key={s}
                    aria-current={current ? "step" : undefined}
                    className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                      current ? "border-brand bg-brand text-on-brand" : done ? "border-brand/40 bg-soft text-ink" : "border-line text-muted"
                    }`}
                  >
                    {done && <Check size={12} />}
                    {STAGE_LABEL[s]}
                  </li>
                );
              })}
            </ol>
          )}
        </header>

        <ul ref={list} data-lenis-prevent className="flex-1 space-y-3 overflow-y-auto p-4 text-[15px] leading-relaxed" aria-live="polite">
          <AnimatePresence initial={false}>
            {messages.map((m, i) => (
              <motion.li
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className={`max-w-[88%] rounded-2xl px-4 py-2.5 ${m.role === "student" ? "ml-auto rounded-br-md bg-brand text-on-brand" : "rounded-bl-md bg-soft"}`}
              >
                {m.role === "examiner" && <span className="mb-0.5 block text-xs font-medium text-brand">{examiner.name}</span>}
                {m.text}
              </motion.li>
            ))}
          </AnimatePresence>
          {phase === "thinking" && (
            <li className="w-fit rounded-2xl rounded-bl-md bg-soft px-4 py-3">
              <Dots />
            </li>
          )}
        </ul>

        {error && (
          <div className="flex items-center justify-between gap-3 border-t border-line bg-red-500/10 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
            <span>{error}</span>
            {phase === "error" && (
              <button className="shrink-0 font-medium underline" onClick={() => void turn()}>
                Coba lagi
              </button>
            )}
          </div>
        )}

        {closing ? (
          <div className="border-t border-line p-4">
            <button className="btn btn-primary w-full py-3" onClick={finish}>
              Lihat hasil ujian
            </button>
          </div>
        ) : (
          <form
            className="space-y-1.5 border-t border-line p-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (canType) submit(input);
            }}
          >
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                className="input flex-1 resize-none"
                value={input}
                maxLength={2000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (canType) submit(input);
                  }
                }}
                placeholder={caseMode ? "Tanyakan data pasien, minta pemeriksaan, atau sampaikan analisis Anda…" : "Ketik jawaban, atau tekan mikrofon untuk mendikte…"}
                disabled={!canType}
              />
              <button
                type="button"
                onClick={dictate}
                disabled={!dictation.supported || !canType}
                aria-label={phase === "listening" ? "Selesai mendikte" : "Mulai mendikte"}
                title={dictation.supported ? undefined : "Browser ini tidak mendukung dikte suara"}
                className={`btn size-11 !p-0 ${phase === "listening" ? "!border-red-600 !bg-red-600 text-white" : ""}`}
              >
                {phase === "listening" ? <Square size={16} /> : <Mic size={18} />}
              </button>
              <button className="btn btn-primary size-11 !p-0" disabled={!canType || !input.trim()} aria-label="Kirim">
                <Send size={17} />
              </button>
            </div>
            <p className="px-1 text-xs text-muted">Enter kirim, Shift+Enter baris baru. Mikrofon hanya aktif saat ditekan.</p>
          </form>
        )}
      </section>
    </div>
  );
}
