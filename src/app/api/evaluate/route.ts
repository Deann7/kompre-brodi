import { z } from "zod";
import { ApiError, throttle, toResponse } from "@/lib/api";
import { generate } from "@/lib/gemini";
import { evalPrompt } from "@/lib/prompts";
import { caseFile, formatSources, search } from "@/lib/retrieval";
import { configSchema, evaluationSchema, messagesSchema, WEIGHTS, type Evaluation } from "@/lib/schemas";

const body = z.object({ config: configSchema, messages: messagesSchema.min(2) });

export async function POST(req: Request) {
  try {
    throttle(req, 10);
    const parsed = body.safeParse(await req.json());
    if (!parsed.success) throw new ApiError(400, "Permintaan tidak valid.");
    const { config, messages } = parsed.data;

    const transcript = messages.map((m) => `${m.role === "examiner" ? "Penguji" : "Mahasiswa"}: ${m.text}`).join("\n");
    const sources = config.caseId
      ? (await caseFile(config.caseId)).text
      : formatSources(await search(`${config.topic} ${transcript.slice(-1500)}`, config.source, 8));

    const res = await generate({
      contents: transcript,
      config: {
        systemInstruction: evalPrompt(config, sources),
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(evaluationSchema),
        temperature: 0.2,
      },
    });

    const result = evaluationSchema.safeParse(JSON.parse(res.text ?? "{}"));
    if (!result.success) throw new ApiError(502, "Format evaluasi dari AI tidak valid. Coba lagi.");

    const c = result.data.categories;
    const overall = Math.round(
      (Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]).reduce((n, k) => n + c[k] * WEIGHTS[k], 0),
    );
    const evaluation: Evaluation = { ...result.data, overall };
    return Response.json(evaluation);
  } catch (e) {
    return toResponse(e);
  }
}
