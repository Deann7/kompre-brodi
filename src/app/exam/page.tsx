"use client";

import { Mic, Square } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { AvatarState } from "@/components/Avatar";
import { useDictation } from "@/hooks/useDictation";
import { save, useStored } from "@/hooks/useStorage";
import { EXAMINERS, type ExamConfig, type Msg } from "@/lib/types";

const Avatar = dynamic(() => import("@/components/Avatar"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-forest/60">Memuat karakter…</div>,
});

type Phase = "thinking" | "listening" | "idle" | "paused" | "error";

const avatarState: Record<Phase, AvatarState> = {
  thinking: "THINKING",
  listening: "LISTENING",
  idle: "IDLE",
  paused: "PAUSED",
  error: "ERROR",
};

const statusText: Record<Phase, string> = {
  thinking: "Berpikir…",
  listening: "Mendengarkan",
  idle: "Menunggu jawaban",
  paused: "Dijeda",
  error: "Terjadi kesalahan",
};

const SILENCE_KEY = "komdef:silence";
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const btn = "rounded-md border border-mint bg-white px-3 py-2 text-sm hover:border-teal disabled:opacity-50";
const loadSilence = () => Number(localStorage.getItem(SILENCE_KEY)) || 2500;

export default function ExamPage() {
  const config = useStored<ExamConfig>("komdef:config", "session");

  if (!config) {
    return (
      <p className="text-sm">
        Konfigurasi ujian tidak ditemukan.{" "}
        <Link href="/" className="text-teal underline">
          Kembali ke beranda
        </Link>
      </p>
    );
  }

  return <Room config={config} />;
}

function Room({ config }: { config: ExamConfig }) {
  const router = useRouter();
  const dictation = useDictation();
  const examiner = EXAMINERS[config.examiner];

  const [messages, setMessages] = useState<Msg[]>([]);
  const [phase, setPhase] = useState<Phase>("thinking");
  const [error, setError] = useState("");
  const [left, setLeft] = useState(config.minutes * 60);
  const [closing, setClosing] = useState(false);
  const [avatarOn, setAvatarOn] = useState(true);
  const [lowPower, setLowPower] = useState(false);
  const [input, setInput] = useState("");
  const [silenceMs, setSilenceMs] = useState(loadSilence);

  const log = useRef<Msg[]>([]);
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
    save(
      "komdef:last",
      { id: crypto.randomUUID(), date: new Date().toISOString(), config, messages: log.current },
      "session",
    );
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
      append({ role: "examiner", text: data.text });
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

  const answered = messages.filter((m) => m.role === "student").length;
  const canType = (phase === "idle" || phase === "listening" || phase === "error") && !closing;

  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <section className="space-y-3">
        <div className="flex items-center justify-between text-sm">
          <div>
            <p className="font-semibold">{examiner.name}</p>
            <p className="text-forest/70" aria-live="polite">
              {statusText[phase]}
            </p>
          </div>
          <div className="text-right">
            <p className="font-mono text-lg">{clock(left)}</p>
            <p className="text-forest/70">
              Jawaban {answered}/{config.questions}
            </p>
          </div>
        </div>

        <div className="h-72 overflow-hidden rounded-lg bg-sage sm:h-96">
          {avatarOn ? (
            <Avatar id={config.examiner} state={avatarState[phase]} lowPower={lowPower} />
          ) : (
            <div className="grid h-full place-items-center text-sm text-forest/70">Karakter disembunyikan</div>
          )}
        </div>

        <p className="text-xs text-forest/70">Topik: {config.topic}</p>

        <div className="flex flex-wrap gap-2">
          <button className={btn} onClick={togglePause} disabled={closing}>
            {phase === "paused" ? "Lanjut" : "Jeda"}
          </button>
          <button className={btn} onClick={() => setAvatarOn((v) => !v)}>
            {avatarOn ? "Sembunyikan karakter" : "Tampilkan karakter"}
          </button>
          <button className={btn} onClick={() => setLowPower((v) => !v)}>
            Hemat daya: {lowPower ? "on" : "off"}
          </button>
          <button className="rounded-md bg-forest px-3 py-2 text-sm text-white" onClick={finish}>
            Akhiri
          </button>
        </div>

        <details className="rounded-md border border-sage bg-white p-3 text-sm">
          <summary className="cursor-pointer font-medium">Pengaturan dikte</summary>
          <label className="mt-3 block space-y-1">
            Dikte berhenti otomatis setelah diam {(silenceMs / 1000).toFixed(1)} dtk
            <input type="range" min={1000} max={6000} step={500} className="w-full" value={silenceMs}
              onChange={(e) => changeSilence(Number(e.target.value))} />
          </label>
        </details>
      </section>

      <section className="flex h-[32rem] flex-col rounded-lg border border-sage bg-white">
        <ul className="flex-1 space-y-2 overflow-y-auto p-3 text-sm" aria-live="polite">
          {messages.map((m, i) => (
            <li key={i} className={m.role === "student" ? "ml-8 rounded-md bg-sage p-2" : "mr-8 rounded-md bg-canvas p-2"}>
              <span className="block text-xs font-medium text-teal">{m.role === "student" ? "Anda" : examiner.name}</span>
              {m.text}
            </li>
          ))}
        </ul>

        {error && (
          <div className="flex items-center justify-between gap-2 border-t border-sage bg-red-50 p-2 text-sm text-red-800">
            <span>{error}</span>
            {phase === "error" && (
              <button className="shrink-0 underline" onClick={() => void turn()}>
                Coba lagi
              </button>
            )}
          </div>
        )}

        {closing ? (
          <div className="border-t border-sage p-3">
            <button className="w-full rounded-md bg-teal px-4 py-2.5 font-medium text-white hover:bg-forest" onClick={finish}>
              Lihat hasil ujian
            </button>
          </div>
        ) : (
          <form
            className="space-y-1 border-t border-sage p-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (canType) submit(input);
            }}
          >
            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                className="flex-1 resize-none rounded-md border border-mint px-3 py-2 text-sm focus:outline-teal disabled:bg-canvas"
                value={input}
                maxLength={2000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (canType) submit(input);
                  }
                }}
                placeholder="Ketik jawaban, atau tekan mikrofon untuk mendikte…"
                disabled={!canType}
              />
              <button
                type="button"
                onClick={dictate}
                disabled={!dictation.supported || !canType}
                aria-label={phase === "listening" ? "Selesai mendikte" : "Mulai mendikte"}
                title={dictation.supported ? undefined : "Browser ini tidak mendukung dikte suara"}
                className={`rounded-md border px-3 py-2 disabled:opacity-50 ${phase === "listening" ? "border-red-600 bg-red-600 text-white" : "border-mint bg-white hover:border-teal"}`}
              >
                {phase === "listening" ? <Square size={18} /> : <Mic size={18} />}
              </button>
              <button className="rounded-md bg-teal px-3 py-2 text-sm text-white disabled:opacity-50" disabled={!canType || !input.trim()}>
                Kirim
              </button>
            </div>
            <p className="px-1 text-xs text-forest/60">
              Enter untuk kirim, Shift+Enter baris baru. Mikrofon hanya aktif saat ditekan; di Chrome audio diproses layanan
              pengenalan suara browser.
            </p>
          </form>
        )}
      </section>
    </div>
  );
}
