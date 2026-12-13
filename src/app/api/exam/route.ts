import { z } from "zod";
import { ApiError, throttle, toResponse } from "@/lib/api";
import { generate, maxTokens, turnModel } from "@/lib/gemini";
import { examPrompt } from "@/lib/prompts";
import { formatSources, retrieve } from "@/lib/retrieval";
import { configSchema, messagesSchema } from "@/lib/schemas";

const body = z.object({ config: configSchema, messages: messagesSchema });

export async function POST(req: Request) {
  try {
    throttle(req);
    const parsed = body.safeParse(await req.json());
    if (!parsed.success) throw new ApiError(400, "Permintaan tidak valid.");
    const { config, messages } = parsed.data;

    const asked = messages.filter((m) => m.role === "examiner").length;
    const closing = asked >= config.questions && messages.at(-1)?.role === "student";
    const lastAnswer = messages.findLast((m) => m.role === "student")?.text ?? "";
    const sources = formatSources(await retrieve(config, `${config.topic} ${lastAnswer}`));

    const contents = messages.length
      ? messages.map((m) => ({ role: m.role === "examiner" ? "model" : "user", parts: [{ text: m.text }] }))
      : [{ role: "user", parts: [{ text: "Mulai ujian." }] }];

    const res = await generate(
      {
        contents,
        config: {
          systemInstruction: examPrompt(config, asked, closing, sources),
          maxOutputTokens: maxTokens(),
          temperature: 0.6,
        },
      },
      turnModel(),
    );
    const text = res.text?.trim();
    if (!text) throw new ApiError(502, "Respons kosong dari Gemini.");
    return Response.json({ text, done: closing });
  } catch (e) {
    return toResponse(e);
  }
}
