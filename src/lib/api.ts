export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function toResponse(e: unknown) {
  if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
  const msg = e instanceof Error ? e.message : "";
  if (/429|quota|RESOURCE_EXHAUSTED/i.test(msg))
    return Response.json({ error: "Kuota gratis Gemini habis. Coba lagi nanti." }, { status: 429 });
  if (/503|UNAVAILABLE|high demand/i.test(msg))
    return Response.json({ error: "Model Gemini sedang sibuk. Coba lagi sebentar." }, { status: 503 });
  if (/404|NOT_FOUND/.test(msg))
    return Response.json({ error: "Model Gemini tidak ditemukan. Periksa GEMINI_TEXT_MODEL di .env.local." }, { status: 502 });
  console.error(e);
  return Response.json({ error: "Terjadi kesalahan pada server." }, { status: 500 });
}

const hits = new Map<string, number[]>();

export function throttle(req: Request, limit = 30) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local";
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= limit) throw new ApiError(429, "Terlalu banyak permintaan. Tunggu sebentar.");
  hits.set(ip, [...recent, now]);
}

export const query = (req: Request) => new URL(req.url).searchParams;
