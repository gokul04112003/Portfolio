import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getGeminiClients,
  sanitizeSpeakableText,
  sanitizeVoiceName,
  VOICE_TEXT_MODEL,
  VOICE_TTS_MODEL,
} from "@/lib/gemini";
import {
  answerLocallyFromPortfolio,
  buildPortfolioSystemInstruction,
  findMentionedProjectIds,
} from "@/lib/portfolio-context";
import { listProjects } from "@/lib/projects-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const historyItemSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().trim().min(1).max(400),
});

const assistantRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Please ask a question first.")
    .max(600, "Please keep questions under 600 characters."),
  history: z.array(historyItemSchema).max(6).optional().default([]),
  streamText: z.boolean().optional().default(true),
  speak: z.boolean().optional().default(false),
  voice: z.string().trim().max(40).optional().default("Kore"),
});

function formatInputWithHistory(
  question: string,
  history: { role: "user" | "assistant"; text: string }[],
): string {
  if (history.length === 0) return question;
  const recent = history
    .slice(-4)
    .map((h) => `${h.role === "user" ? "Visitor" : "Guide"}: ${h.text}`)
    .join("\n");
  return `Recent context:\n${recent}\n\nVisitor question: ${question}`;
}

export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await req.json().catch(() => null);
    const parsed = assistantRequestSchema.safeParse(body);
    if (!parsed.success) {
      metric("portfolio.assistant.requests", 1, { outcome: "invalid" });
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid question payload." },
        { status: 400 },
      );
    }

    const { question, history, streamText, speak } = parsed.data;
    const selectedVoice = sanitizeVoiceName(parsed.data.voice);
    const projects = await listProjects();
    const clients = getGeminiClients();

    if (!clients) {
      const local = answerLocallyFromPortfolio(question, projects);
      metric("portfolio.assistant.requests", 1, {
        outcome: "fallback",
        provider: "local",
      });
      return NextResponse.json({
        answer: local.answer,
        matchedProjectIds: local.matchedProjectIds,
        audioBase64: null,
        audioMimeType: null,
        ttsFallback: true,
        source: "local-fallback",
        voice: selectedVoice,
        voiceModel: null,
        setupHint:
          "Add GEMINI_API_KEY in .env.local (and Vercel env vars) to enable Gemini 3.5 Flash-Lite + Gemini 3.8 Flash-Lite TTS voice.",
      });
    }

    const systemInstruction = buildPortfolioSystemInstruction(projects);
    const promptInput = formatInputWithHistory(question, history);

    // Fast NDJSON streaming mode (used by the voice widget: first text token ~0.75s, full reply ~0.86s!)
    if (streamText && !speak) {
      const encoder = new TextEncoder();
      const ndjson = new ReadableStream<Uint8Array>({
        async start(controller) {
          const send = (payload: Record<string, unknown>) => {
            controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
          };

          let answer = "";
          let emittedFirst = false;

          try {
            const geminiStream = await clients.ai.interactions.create({
              model: VOICE_TEXT_MODEL,
              system_instruction: systemInstruction,
              input: promptInput,
              generation_config: {
                thinking_level: "minimal",
              },
              store: false,
              stream: true,
            });

            for await (const event of geminiStream) {
              if (req.signal.aborted) break;
              if (event.event_type === "step.delta" && event.delta?.type === "text") {
                const chunk = event.delta.text ?? "";
                if (!chunk) continue;
                if (!emittedFirst) {
                  emittedFirst = true;
                  metric(
                    "portfolio.assistant.text_first_token_ms",
                    performance.now() - startedAt,
                  );
                }
                answer += chunk;
                send({ type: "delta", text: chunk });
              }
            }

            const finalAnswer = answer.trim();
            if (!finalAnswer) {
              const local = answerLocallyFromPortfolio(question, projects);
              send({
                type: "done",
                answer: local.answer,
                matchedProjectIds: local.matchedProjectIds,
                source: "local-fallback",
                ttsFallback: true,
                model: VOICE_TEXT_MODEL,
                voice: selectedVoice,
                voiceModel: null,
              });
            } else {
              const matchedProjectIds = findMentionedProjectIds(
                `${question} ${finalAnswer}`,
                projects,
              );
              send({
                type: "done",
                answer: finalAnswer,
                matchedProjectIds,
                source: "gemini",
                ttsFallback: false,
                model: VOICE_TEXT_MODEL,
                voice: selectedVoice,
                voiceModel: VOICE_TTS_MODEL,
              });
            }

            metric("portfolio.assistant.requests", 1, {
              outcome: "success",
              provider: "gemini",
              mode: "stream",
            });
            controller.close();
          } catch (streamErr) {
            console.error("[POST /api/assistant] stream failed:", streamErr);
            const local = answerLocallyFromPortfolio(question, projects);
            metric("portfolio.assistant.requests", 1, {
              outcome: "error",
              provider: "gemini_text",
            });
            send({
              type: "done",
              answer: local.answer,
              matchedProjectIds: local.matchedProjectIds,
              source: "local-fallback",
              ttsFallback: true,
              ttsWarning: "Gemini API unavailable — answered using live portfolio data and browser voice.",
              voice: selectedVoice,
              voiceModel: null,
            });
            controller.close();
          } finally {
            metric("portfolio.assistant.duration_ms", performance.now() - startedAt);
          }
        },
      });

      return new Response(ndjson, {
        status: 200,
        headers: {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }

    // Non-streaming JSON mode (also streams Gemini internally for speed)
    let answer = "";
    try {
      const geminiStream = await clients.ai.interactions.create({
        model: VOICE_TEXT_MODEL,
        system_instruction: systemInstruction,
        input: promptInput,
        generation_config: {
          thinking_level: "minimal",
        },
        store: false,
        stream: true,
      });
      for await (const event of geminiStream) {
        if (event.event_type === "step.delta" && event.delta?.type === "text") {
          answer += event.delta.text ?? "";
        }
      }
      answer = answer.trim();
    } catch (geminiErr) {
      console.error("[POST /api/assistant] Gemini text generation failed:", geminiErr);
      const local = answerLocallyFromPortfolio(question, projects);
      metric("portfolio.assistant.requests", 1, {
        outcome: "error",
        provider: "gemini_text",
      });
      return NextResponse.json({
        answer: local.answer,
        matchedProjectIds: local.matchedProjectIds,
        audioBase64: null,
        audioMimeType: null,
        ttsFallback: true,
        source: "local-fallback",
        voice: selectedVoice,
        voiceModel: null,
        ttsWarning: "Gemini API call failed — answered using live portfolio data and browser voice.",
      });
    }

    if (!answer) {
      answer = answerLocallyFromPortfolio(question, projects).answer;
    }

    const matchedProjectIds = findMentionedProjectIds(
      `${question} ${answer}`,
      projects,
    );

    let audioBase64: string | null = null;
    let audioMimeType: string | null = null;
    let ttsFallback = false;
    let ttsWarning: string | undefined;

    if (speak) {
      const ttsStartedAt = performance.now();
      try {
        const speakableText = sanitizeSpeakableText(answer);
        const ttsInteraction = await clients.aiBeta.interactions.create({
          model: VOICE_TTS_MODEL,
          input: [
            {
              type: "user_input",
              content: [
                {
                  type: "text",
                  text: speakableText,
                  annotations: [
                    {
                      type: "speech_metadata",
                      style: "warm, confident, natural, and concise",
                    },
                  ],
                },
              ],
            },
          ],
          response_format: {
            type: "audio",
            mime_type: "audio/wav",
          },
          generation_config: {
            speech_config: [{ voice: selectedVoice }],
          },
          store: false,
        });

        if (ttsInteraction.output_audio?.data) {
          audioBase64 = ttsInteraction.output_audio.data;
          audioMimeType = ttsInteraction.output_audio.mime_type || "audio/wav";
          metric("portfolio.assistant.tts", 1, { outcome: "success" });
        } else {
          ttsFallback = true;
          ttsWarning = "Voice model returned no audio — using browser voice playback.";
          metric("portfolio.assistant.tts", 1, { outcome: "empty" });
        }
      } catch (ttsErr) {
        console.error("[POST /api/assistant] Gemini TTS failed:", ttsErr);
        ttsFallback = true;
        ttsWarning = "Gemini voice synthesis unavailable — using browser voice playback.";
        metric("portfolio.assistant.tts", 1, { outcome: "error" });
      } finally {
        metric("portfolio.assistant.tts_duration_ms", performance.now() - ttsStartedAt);
      }
    }

    metric("portfolio.assistant.requests", 1, {
      outcome: "success",
      provider: "gemini",
      mode: speak ? "voice_unary" : "text",
    });

    return NextResponse.json({
      answer,
      matchedProjectIds,
      audioBase64,
      audioMimeType,
      ttsFallback,
      ...(ttsWarning ? { ttsWarning } : {}),
      source: "gemini",
      model: VOICE_TEXT_MODEL,
      voice: selectedVoice,
      voiceModel: VOICE_TTS_MODEL,
    });
  } catch (err) {
    metric("portfolio.assistant.requests", 1, { outcome: "error" });
    console.error("[POST /api/assistant]", err);
    return NextResponse.json(
      { error: "Unable to answer right now. Please try again." },
      { status: 500 },
    );
  } finally {
    metric("portfolio.assistant.duration_ms", performance.now() - startedAt);
  }
}
