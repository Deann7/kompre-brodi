import { useCallback, useRef, useSyncExternalStore } from "react";

type Result = { 0: { transcript: string } };
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<Result> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;
type Handlers = { onText(text: string): void; onDone(text: string): void; onError(code: string): void };
type Active = { stop(): void; finish(): void };

const getCtor = (): RecognitionCtor | null => {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

const noop = () => () => {};

export const useSpeechSupport = () => useSyncExternalStore(noop, () => getCtor() !== null, () => false);

export function useDictation() {
  const supported = useSpeechSupport();
  const active = useRef<Active | null>(null);

  const stop = useCallback(() => {
    active.current?.stop();
    active.current = null;
  }, []);

  const start = useCallback(
    (h: Handlers, silenceMs: number) => {
      const Ctor = getCtor();
      if (!Ctor) return h.onError("unsupported");
      stop();

      const r = new Ctor();
      r.lang = "id-ID";
      r.continuous = true;
      r.interimResults = true;

      let text = "";
      let timer: ReturnType<typeof setTimeout> | undefined;
      let closed = false;

      const close = () => {
        closed = true;
        clearTimeout(timer);
        r.onresult = r.onerror = r.onend = null;
        r.abort();
        if (active.current === handle) active.current = null;
      };
      const finish = () => {
        if (closed) return;
        const result = text.trim();
        close();
        h.onDone(result);
      };
      const handle: Active = { stop: close, finish };

      r.onresult = (e) => {
        text = Array.from(e.results, (x) => x[0].transcript).join(" ");
        h.onText(text);
        clearTimeout(timer);
        timer = setTimeout(finish, silenceMs);
      };
      r.onerror = (e) => {
        if (e.error === "aborted") return;
        if (e.error === "no-speech") return finish();
        close();
        h.onError(e.error);
      };
      r.onend = finish;

      active.current = handle;
      try {
        r.start();
      } catch {
        close();
        h.onError("start-failed");
      }
    },
    [stop],
  );

  const finish = useCallback(() => active.current?.finish(), []);

  return { supported, start, finish, stop };
}
