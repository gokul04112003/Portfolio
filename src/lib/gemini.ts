import { GoogleGenAI } from "@google/genai";

export const VOICE_TEXT_MODEL = "gemini-3.5-flash-lite";
export const VOICE_TTS_MODEL = "gemini-3.8-flash-lite-tts";
export const TTS_SAMPLE_RATE = 24000;

export const ALLOWED_VOICES = new Set([
  "Kore",
  "Puck",
  "Charon",
  "Fenrir",
  "Aoede",
  "Leda",
  "Orus",
  "Zephyr",
]);

let cachedKey = "";
let cachedClient: GoogleGenAI | null = null;
let cachedBetaClient: GoogleGenAI | null = null;

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function getGeminiClients(): {
  ai: GoogleGenAI;
  aiBeta: GoogleGenAI;
} | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  if (!cachedClient || !cachedBetaClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({ apiKey });
    cachedBetaClient = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });
  }

  return { ai: cachedClient, aiBeta: cachedBetaClient };
}

export function sanitizeVoiceName(voice?: string | null): string {
  if (!voice) return "Kore";
  const trimmed = voice.trim();
  return ALLOWED_VOICES.has(trimmed) ? trimmed : "Kore";
}

export function sanitizeSpeakableText(text: string): string {
  return text
    .replace(/[*_`#]+/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 600);
}
