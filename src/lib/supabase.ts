import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./api";

export const BUCKET = "materials";

let client: SupabaseClient | null = null;

const credentials = () => ({
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

export const dbEnabled = () => {
  const { url, key } = credentials();
  return Boolean(url && key);
};

export function db() {
  const { url, key } = credentials();
  if (!url || !key) throw new ApiError(503, "Supabase belum diatur di .env.local");
  return (client ??= createClient(url, key, { auth: { persistSession: false } }));
}

export function must<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) {
    console.error(res.error);
    throw new ApiError(502, "Gagal mengakses database. Pastikan migrasi SQL sudah dijalankan.");
  }
  return res.data as T;
}
