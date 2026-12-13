import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { ApiError } from "./api";

type Params = Omit<Parameters<GoogleGenAI["models"]["generateContent"]>[0], "model">;

let client: GoogleGenAI | null = null;

export function gemini() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new ApiError(503, "GEMINI_API_KEY belum diatur di .env.local");
  return (client ??= new GoogleGenAI({ apiKey: key, httpOptions: { apiVersion: "v1beta" } }));
}

export const textModel = () => process.env.GEMINI_TEXT_MODEL || "gemini-flash-latest";
export const turnModel = () => process.env.GEMINI_TURN_MODEL || textModel();
export const maxTokens = () => Number(process.env.GEMINI_MAX_OUTPUT_TOKENS) || 2048;

const overloaded = (e: unknown) => /503|UNAVAILABLE|high demand/i.test(e instanceof Error ? e.message : "");
const exhausted = (e: unknown) => /429|RESOURCE_EXHAUSTED/i.test(e instanceof Error ? e.message : "");

export async function generate(params: Params, model = textModel()) {
  for (let attempt = 0, current = model; ; attempt++) {
    try {
      const res = await gemini().models.generateContent({
        ...params,
        model: current,
        config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }, ...params.config },
      });
      if (res.candidates?.[0]?.finishReason === "MAX_TOKENS") throw new ApiError(502, "Respons AI terpotong. Coba lagi.");
      return res;
    } catch (e) {
      if (exhausted(e) && current !== turnModel()) {
        current = turnModel();
        continue;
      }
      if (!overloaded(e) || attempt >= 2) throw e;
      await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
    }
  }
}
