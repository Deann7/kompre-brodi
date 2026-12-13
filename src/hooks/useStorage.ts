import { useMemo, useSyncExternalStore } from "react";

type Area = "local" | "session";

const store = (area: Area) => (area === "local" ? window.localStorage : window.sessionStorage);
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  return () => window.removeEventListener("storage", cb);
};

export function useStored<T>(key: string, area: Area = "local"): T | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => store(area).getItem(key),
    () => null,
  );
  return useMemo(() => (raw ? (JSON.parse(raw) as T) : null), [raw]);
}

export const save = (key: string, value: unknown, area: Area = "local") =>
  store(area).setItem(key, JSON.stringify(value));
