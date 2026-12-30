import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getGeminiClients,
  sanitizeSpeakableText,
  sanitizeVoiceName,
  TTS_SAMPLE_RATE,
  VOICE_TTS_MODEL,
} from "@/lib/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ttsRequestSchema = z.object({
  text: z.string().trim().min(1, "Text is required.").max(800),
  voice: z.string().trim().max(40).optional().default("Kore"),
});

/**
 * Streams raw 24 kHz 16-bit little-endian mono PCM (audio/l16) directly from
 * gemini-3.8-flash-lite-tts so the browser begins speaking on the first chunk
 * (~0.9s) instead of waiting for full WAV synthesis (~5-6s).
 */
export async function POST(req: NextRequest) {
  const startedAt = performance.now();
  try {
    const body = await req.json().catch(() => null);
    const parsed = ttsRequestSchema.safeParse(body);
    if (!parsed.success) {
      metric("portfolio.assistant.tts", 1, { outcome: "invalid", mode: "stream" });
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid TTS payload." },
        { status: 400 },
      );
    }

    const clients = getGeminiClients();
    if (!clients) {
      metric("portfolio.assistant.tts", 1, { outcome: "unconfigured", mode: "stream" });
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured." },
        { status: 503 },
      );
    }

    const speakableText = sanitizeSpeakableText(parsed.data.text);
    const selectedVoice = sanitizeVoiceName(parsed.data.voice);

    const geminiStream = await clients.aiBeta.interactions.create({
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
                  style: "warm, natural, crisp, and conversational",
                },
              ],
            },
          ],
        },
      ],
      generation_config: {
        speech_config: [{ voice: selectedVoice }],
      },
      stream: true,
      store: false,
    });

    const encoderStream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let emittedFirst = false;
        let carryByte: number | null = null;
        try {
          for await (const event of geminiStream) {
            if (req.signal.aborted) break;
            if (event.event_type === "step.delta" && event.delta?.type === "audio") {
              const b64 = event.delta.data;
              if (!b64) continue;
              if (!emittedFirst) {
                emittedFirst = true;
                metric(
                  "portfolio.assistant.tts_first_chunk_ms",
                  performance.now() - startedAt,
                );
              }
              const raw = Buffer.from(b64, "base64");
              let combined: Uint8Array;
              if (carryByte !== null) {
                combined = new Uint8Array(raw.length + 1);
                combined[0] = carryByte;
                combined.set(raw, 1);
                carryByte = null;
              } else {
                combined = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
              }
              // Keep Int16 PCM sample boundaries aligned across chunks
              if (combined.byteLength % 2 === 1) {
                carryByte = combined[combined.byteLength - 1];
                combined = combined.subarray(0, combined.byteLength - 1);
              }
              if (combined.byteLength > 0) {
                controller.enqueue(combined.slice());
              }
            }
          }
          metric("portfolio.assistant.tts", 1, {
            outcome: emittedFirst ? "success" : "empty",
            mode: "stream",
          });
          controller.close();
        } catch (streamErr) {
          metric("portfolio.assistant.tts", 1, { outcome: "error", mode: "stream" });
          console.error("[POST /api/assistant/tts] stream error:", streamErr);
          controller.error(streamErr);
        } finally {
          metric("portfolio.assistant.tts_duration_ms", performance.now() - startedAt);
        }
      },
    });

    return new Response(encoderStream, {
      status: 200,
      headers: {
        "Content-Type": `audio/l16; rate=${TTS_SAMPLE_RATE}`,
        "Cache-Control": "no-store",
        "X-Voice-Model": VOICE_TTS_MODEL,
        "X-Sample-Rate": String(TTS_SAMPLE_RATE),
      },
    });
  } catch (err) {
    metric("portfolio.assistant.tts", 1, { outcome: "error", mode: "stream" });
    console.error("[POST /api/assistant/tts]", err);
    return NextResponse.json(
      { error: "Unable to stream voice audio." },
      { status: 500 },
    );
  }
}
