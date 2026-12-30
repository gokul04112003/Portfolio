"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { PROFILE, type ProjectCaseStudy } from "@/data/portfolio";

interface VoiceAssistantWidgetProps {
  projects: ProjectCaseStudy[];
  theme: "dark" | "cream";
  onOpenProject: (project: ProjectCaseStudy) => void;
}

interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  matchedProjectIds?: string[];
  wavBlobUrl?: string | null;
  ttsFallback?: boolean;
  source?: "gemini" | "local-fallback";
  voiceModel?: string | null;
  warning?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface SpeechRecognitionResultEvent {
  results: {
    [index: number]: {
      isFinal: boolean;
      [index: number]: {
        transcript: string;
      };
    };
    length: number;
  };
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

const PCM_SAMPLE_RATE = 24000;

const VOICE_OPTIONS = [
  { id: "Kore", label: "Kore (Warm)" },
  { id: "Puck", label: "Puck (Upbeat)" },
  { id: "Charon", label: "Charon (Calm)" },
  { id: "Aoede", label: "Aoede (Clear)" },
  { id: "Fenrir", label: "Fenrir (Bold)" },
  { id: "Zephyr", label: "Zephyr (Bright)" },
];

const STARTER_PROMPTS = [
  "What Gen AI projects are here?",
  "Walk me through Hospital Agent",
  "What tech stack do you use?",
  "How can I contact Gokulraj?",
];

const WAVE_BAR_DELAYS = [0, 0.14, 0.28, 0.18, 0.08, 0.22, 0.12];

function buildWavBlobFromPcm(chunks: Uint8Array[], sampleRate: number): Blob {
  const totalBytes = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const buffer = new ArrayBuffer(44 + totalBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + totalBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeStr(36, "data");
  view.setUint32(40, totalBytes, true);

  const out = new Uint8Array(buffer, 44);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Blob([buffer], { type: "audio/wav" });
}

export function VoiceAssistantWidget({
  projects,
  theme,
  onOpenProject,
}: VoiceAssistantWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [voice, setVoice] = useState("Kore");
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [loading, setLoading] = useState(false);
  const [streamingVoice, setStreamingVoice] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [setupHint, setSetupHint] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const blobUrlsRef = useRef<string[]>([]);
  const playbackGenRef = useRef(0);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const stopPlayback = useCallback(() => {
    playbackGenRef.current += 1;
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;

    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped nodes
      }
    }
    activeSourcesRef.current = [];

    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setStreamingVoice(false);
    setSpeaking(false);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
      recognitionRef.current?.stop();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      for (const url of blobUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      blobUrlsRef.current = [];
    };
  }, [stopPlayback]);

  useEffect(() => {
    if (open) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, open]);

  const speakWithBrowser = useCallback(
    (text: string) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      stopPlayback();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.04;
      utterance.pitch = 1.0;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [stopPlayback],
  );

  const streamGeminiVoice = useCallback(
    async (messageId: string, text: string, selectedVoice: string) => {
      stopPlayback();
      const gen = playbackGenRef.current;
      const controller = new AbortController();
      ttsAbortRef.current = controller;
      setStreamingVoice(true);

      try {
        const res = await fetch("/api/assistant/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, voice: selectedVoice }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error("Voice stream unavailable");
        }

        const sampleRateHeader = Number(res.headers.get("X-Sample-Rate"));
        const sampleRate =
          Number.isFinite(sampleRateHeader) && sampleRateHeader >= 8000
            ? sampleRateHeader
            : PCM_SAMPLE_RATE;

        const AudioCtxCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtxCtor) {
          throw new Error("Web Audio API unavailable");
        }

        if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
          audioCtxRef.current = new AudioCtxCtor();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          await ctx.resume().catch(() => {});
        }

        const reader = res.body.getReader();
        let carryByte: number | null = null;
        let nextStartTime = ctx.currentTime + 0.04;
        let receivedAny = false;
        const collectedChunks: Uint8Array[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (playbackGenRef.current !== gen || controller.signal.aborted) {
            await reader.cancel().catch(() => {});
            return;
          }
          if (!value || value.byteLength === 0) continue;

          let aligned: Uint8Array;
          if (carryByte !== null) {
            aligned = new Uint8Array(value.byteLength + 1);
            aligned[0] = carryByte;
            aligned.set(value, 1);
            carryByte = null;
          } else {
            aligned = value;
          }

          if (aligned.byteLength % 2 === 1) {
            carryByte = aligned[aligned.byteLength - 1];
            aligned = aligned.subarray(0, aligned.byteLength - 1);
          }
          if (aligned.byteLength === 0) continue;

          const chunkCopy = new Uint8Array(aligned);
          collectedChunks.push(chunkCopy);

          const sampleCount = chunkCopy.byteLength / 2;
          const view = new DataView(
            chunkCopy.buffer,
            chunkCopy.byteOffset,
            chunkCopy.byteLength,
          );
          const audioBuffer = ctx.createBuffer(1, sampleCount, sampleRate);
          const channel = audioBuffer.getChannelData(0);
          for (let i = 0; i < sampleCount; i += 1) {
            channel[i] = view.getInt16(i * 2, true) / 32768;
          }

          const source = ctx.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(ctx.destination);
          const startAt = Math.max(ctx.currentTime + 0.02, nextStartTime);
          source.start(startAt);
          nextStartTime = startAt + audioBuffer.duration;
          activeSourcesRef.current.push(source);

          source.onended = () => {
            activeSourcesRef.current = activeSourcesRef.current.filter(
              (s) => s !== source,
            );
            if (
              playbackGenRef.current === gen &&
              activeSourcesRef.current.length === 0
            ) {
              setSpeaking(false);
            }
          };

          if (!receivedAny) {
            receivedAny = true;
            setStreamingVoice(false);
            setSpeaking(true);
          }
        }

        if (playbackGenRef.current !== gen) return;
        setStreamingVoice(false);

        if (!receivedAny) {
          throw new Error("Voice stream returned no audio");
        }

        // Cache assembled WAV locally so Replay plays instantly with zero API latency
        const wavBlob = buildWavBlobFromPcm(collectedChunks, sampleRate);
        const wavUrl = URL.createObjectURL(wavBlob);
        blobUrlsRef.current.push(wavUrl);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, wavBlobUrl: wavUrl, ttsFallback: false }
              : m,
          ),
        );
      } catch (err) {
        if (controller.signal.aborted || playbackGenRef.current !== gen) return;
        console.warn("[VoiceAssistantWidget] Streaming TTS failed, falling back:", err);
        setStreamingVoice(false);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  ttsFallback: true,
                  warning: "Gemini voice stream unavailable — using browser voice.",
                }
              : m,
          ),
        );
        speakWithBrowser(text);
      }
    },
    [speakWithBrowser, stopPlayback],
  );

  const replayMessage = useCallback(
    (msg: AssistantMessage) => {
      if (msg.wavBlobUrl) {
        stopPlayback();
        const audio = new Audio(msg.wavBlobUrl);
        audioRef.current = audio;
        audio.onplay = () => setSpeaking(true);
        audio.onended = () => setSpeaking(false);
        audio.onerror = () => {
          setSpeaking(false);
          speakWithBrowser(msg.text);
        };
        void audio.play().catch(() => speakWithBrowser(msg.text));
        return;
      }
      if (msg.source === "gemini" && !msg.ttsFallback) {
        void streamGeminiVoice(msg.id, msg.text, voice);
        return;
      }
      speakWithBrowser(msg.text);
    },
    [speakWithBrowser, stopPlayback, streamGeminiVoice, voice],
  );

  const sendQuestion = useCallback(
    async (rawQuestion: string) => {
      const question = rawQuestion.trim();
      if (!question || loading) return;

      stopPlayback();
      setErrorText(null);
      setInput("");
      setInterimTranscript("");

      const userMsg: AssistantMessage = {
        id: `user-${Date.now()}`,
        role: "user",
        text: question,
      };
      setMessages((prev) => [...prev, userMsg]);
      setLoading(true);

      const assistantId = `assistant-${Date.now()}`;
      const historyPayload = messages.slice(-4).map((m) => ({
        role: m.role,
        text: m.text.slice(0, 380),
      }));

      try {
        // Phase 1: Stream text tokens immediately (~0.75s first token, ~0.86s total)
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question,
            history: historyPayload,
            streamText: true,
            speak: false,
            voice,
          }),
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || "Unable to reach the AI assistant.");
        }

        const contentType = res.headers.get("content-type") ?? "";
        let finalAnswer = "";
        let matchedProjectIds: string[] = [];
        let source: "gemini" | "local-fallback" = "gemini";
        let useBrowserOnly = false;
        let voiceModel: string | null = null;
        let warning: string | undefined;
        let nextSetupHint: string | null = null;

        if (contentType.includes("application/x-ndjson") && res.body) {
          // Add placeholder bubble right away so streamed tokens paint smoothly
          setMessages((prev) => [
            ...prev,
            {
              id: assistantId,
              role: "assistant",
              text: "",
              source: "gemini",
            },
          ]);

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let streamedText = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() ?? "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              const event = JSON.parse(trimmed) as {
                type: "delta" | "done";
                text?: string;
                answer?: string;
                matchedProjectIds?: string[];
                source?: "gemini" | "local-fallback";
                ttsFallback?: boolean;
                ttsWarning?: string;
                voiceModel?: string | null;
                setupHint?: string;
              };
              if (event.type === "delta" && event.text) {
                streamedText += event.text;
                setLoading(false);
                const snap = streamedText;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId ? { ...m, text: snap } : m,
                  ),
                );
              } else if (event.type === "done") {
                finalAnswer = event.answer ?? streamedText;
                matchedProjectIds = event.matchedProjectIds ?? [];
                source = event.source ?? "gemini";
                useBrowserOnly =
                  source !== "gemini" || Boolean(event.ttsFallback);
                voiceModel = event.voiceModel ?? null;
                warning = event.ttsWarning;
                nextSetupHint = event.setupHint ?? null;
              }
            }
          }
          if (!finalAnswer) finalAnswer = streamedText.trim();
        } else {
          const data = (await res.json().catch(() => ({}))) as {
            answer?: string;
            matchedProjectIds?: string[];
            ttsFallback?: boolean;
            ttsWarning?: string;
            source?: "gemini" | "local-fallback";
            voiceModel?: string | null;
            setupHint?: string;
          };
          finalAnswer = data.answer ?? "";
          matchedProjectIds = data.matchedProjectIds ?? [];
          source = data.source ?? "local-fallback";
          useBrowserOnly = source !== "gemini" || Boolean(data.ttsFallback);
          voiceModel = data.voiceModel ?? null;
          warning = data.ttsWarning;
          nextSetupHint = data.setupHint ?? null;
        }

        if (!finalAnswer) {
          throw new Error("Unable to reach the AI assistant.");
        }

        setSetupHint(nextSetupHint);
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === assistantId);
          const updated: AssistantMessage = {
            id: assistantId,
            role: "assistant",
            text: finalAnswer,
            matchedProjectIds,
            wavBlobUrl: null,
            ttsFallback: useBrowserOnly,
            source,
            voiceModel,
            warning,
          };
          return exists
            ? prev.map((m) => (m.id === assistantId ? updated : m))
            : [...prev, updated];
        });
        setLoading(false);

        // Phase 2: Stream Gemini 3.8 Flash-Lite TTS immediately as audio chunks arrive (~0.9s TTFA)
        if (autoSpeak) {
          if (useBrowserOnly) {
            speakWithBrowser(finalAnswer);
          } else {
            void streamGeminiVoice(assistantId, finalAnswer, voice);
          }
        }
      } catch (err) {
        setLoading(false);
        setErrorText(
          err instanceof Error ? err.message : "Something went wrong.",
        );
      }
    },
    [
      autoSpeak,
      loading,
      messages,
      speakWithBrowser,
      stopPlayback,
      streamGeminiVoice,
      voice,
    ],
  );

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    setErrorText(null);
    stopPlayback();

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setErrorText(
        "Microphone speech recognition is not supported in this browser. Type your question instead.",
      );
      return;
    }

    const recognition = new Recognition();
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    let finalText = "";
    recognition.onresult = (event) => {
      let interim = "";
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const piece = res[0]?.transcript ?? "";
        if (res.isFinal) {
          finalText += piece;
        } else {
          interim += piece;
        }
      }
      setInterimTranscript(interim || finalText);
      if (finalText.trim()) {
        setListening(false);
        recognition.stop();
        void sendQuestion(finalText.trim());
      }
    };
    recognition.onerror = (event) => {
      setListening(false);
      setInterimTranscript("");
      if (event.error && event.error !== "aborted" && event.error !== "no-speech") {
        setErrorText(
          `Microphone error (${event.error}). You can type your question instead.`,
        );
      }
    };
    recognition.onend = () => {
      setListening(false);
      setInterimTranscript("");
    };

    try {
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setErrorText("Could not start microphone capture.");
    }
  };

  const resetChat = () => {
    stopPlayback();
    setMessages([]);
    setErrorText(null);
    setInterimTranscript("");
  };

  const isCream = theme === "cream";
  const statusLabel = listening
    ? "Listening..."
    : loading
      ? "Thinking..."
      : streamingVoice
        ? "Starting voice..."
        : speaking
          ? "Speaking..."
          : `${projects.length} live projects synced`;

  return (
    <>
      {/* Floating Trigger Pill */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI voice assistant"
          className={`fixed right-5 bottom-5 z-40 inline-flex cursor-pointer items-center gap-2.5 rounded-full border px-4 py-2.5 font-display text-xs font-semibold shadow-2xl backdrop-blur-md transition hover:scale-[1.03] sm:right-7 sm:bottom-7 sm:text-sm ${
            isCream
              ? "border-[#191715]/20 bg-[#191715] text-[#eae4da] hover:bg-[#c83e2b]"
              : "border-[#ede26a]/45 bg-[#120e0a]/90 text-[#f5f1e8] hover:border-[#ede26a] hover:text-[#ede26a]"
          }`}
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#ede26a] opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#ede26a]" />
          </span>
          <Sparkles className="h-4 w-4 text-[#ede26a]" aria-hidden="true" />
          Ask AI · Voice
        </button>
      )}

      {/* Expandable Voice Assistant Panel */}
      {open && (
        <aside
          role="dialog"
          aria-modal="false"
          aria-label="Portfolio AI voice assistant"
          className="fixed right-3 bottom-3 z-50 flex h-[min(600px,84dvh)] w-[min(410px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c0a08]/95 text-[#f5f1e8] shadow-2xl backdrop-blur-xl sm:right-6 sm:bottom-6"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#ede26a]/40 bg-[#ede26a]/10 text-[#ede26a]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-sm font-bold leading-tight text-[#f5f1e8]">
                  {PROFILE.name.split(" ")[0]} AI Guide
                </p>
                <p className="font-mono text-[10px] text-[#ede26a]/85">{statusLabel}</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (autoSpeak) stopPlayback();
                  setAutoSpeak((v) => !v);
                }}
                aria-label={
                  autoSpeak ? "Mute auto voice replies" : "Enable auto voice replies"
                }
                className={`cursor-pointer rounded-lg p-1.5 transition ${
                  autoSpeak
                    ? "text-[#ede26a] hover:bg-white/10"
                    : "text-[#f5f1e8]/45 hover:bg-white/10 hover:text-[#f5f1e8]"
                }`}
              >
                {autoSpeak ? (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={resetChat}
                  aria-label="Clear conversation"
                  className="cursor-pointer rounded-lg p-1.5 text-[#f5f1e8]/55 transition hover:bg-white/10 hover:text-[#f5f1e8]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  stopPlayback();
                  recognitionRef.current?.stop();
                  setOpen(false);
                }}
                aria-label="Close AI voice assistant"
                className="cursor-pointer rounded-lg p-1.5 text-[#f5f1e8]/60 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Voice Model Selector & Live Waveform Bar */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.02] px-4 py-2">
            <label className="flex items-center gap-2 font-mono text-[10px] text-[#f5f1e8]/65">
              <span>Voice</span>
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                aria-label="Select voice model speaker"
                className="rounded-md border border-white/15 bg-black/70 px-2 py-1 font-mono text-[10px] text-[#f5f1e8] focus:border-[#ede26a]/60 focus:outline-none"
              >
                {VOICE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center gap-2">
              <div className="flex h-4 items-center gap-[3px]" aria-hidden="true">
                {WAVE_BAR_DELAYS.map((delay, idx) => (
                  <span
                    key={idx}
                    style={{ animationDelay: `${delay}s` }}
                    className={`w-[3px] rounded-full transition-all ${
                      listening
                        ? "animate-voice-wave h-4 bg-[#c83e2b]"
                        : speaking
                          ? "animate-voice-wave h-4 bg-[#ede26a]"
                          : loading || streamingVoice
                            ? "animate-voice-wave h-2.5 bg-[#f5f1e8]/60"
                            : "h-1.5 bg-white/20"
                    }`}
                  />
                ))}
              </div>
              {(speaking || streamingVoice) && (
                <button
                  type="button"
                  onClick={stopPlayback}
                  aria-label="Stop voice playback"
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 px-1.5 py-0.5 font-mono text-[10px] text-[#ede26a] hover:bg-white/10"
                >
                  <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                  Stop
                </button>
              )}
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 && (
              <div className="space-y-4">
                <p className="text-xs leading-relaxed text-[#f5f1e8]/75">
                  Ask me anything about {PROFILE.name}&apos;s projects, architecture,
                  tech stack, or contact details — by voice or text. Every time you add
                  or edit a project, I read the latest data live.
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendQuestion(prompt)}
                      className="cursor-pointer rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-left font-mono text-[11px] text-[#f5f1e8]/85 transition hover:border-[#ede26a]/50 hover:text-[#ede26a]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "rounded-br-sm bg-[#ede26a] font-medium text-[#191715]"
                      : "rounded-bl-sm border border-white/12 bg-white/[0.05] text-[#f5f1e8]"
                  }`}
                >
                  {msg.text}
                </div>

                {msg.role === "assistant" && (
                  <div className="mt-1.5 flex max-w-[92%] flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => replayMessage(msg)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[10px] text-[#ede26a]/90 hover:border-[#ede26a]/50"
                    >
                      <Volume2 className="h-3 w-3" aria-hidden="true" />
                      {msg.wavBlobUrl
                        ? "Replay Gemini Voice"
                        : msg.source === "gemini" && !msg.ttsFallback
                          ? "Play Gemini Voice"
                          : "Play Voice"}
                    </button>

                    <span className="font-mono text-[9px] text-[#f5f1e8]/45">
                      {msg.source === "gemini" && !msg.ttsFallback
                        ? `${msg.voiceModel ?? "gemini-3.8-flash-lite-tts"}`
                        : "Browser voice"}
                    </span>

                    {msg.matchedProjectIds &&
                      msg.matchedProjectIds.map((pid) => {
                        const proj = projectMap.get(pid);
                        if (!proj) return null;
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              onOpenProject(proj);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#ede26a]/30 bg-[#ede26a]/10 px-2 py-0.5 font-mono text-[10px] text-[#ede26a] hover:bg-[#ede26a]/20"
                          >
                            {proj.title}
                            <ArrowUpRight className="h-2.5 w-2.5" aria-hidden="true" />
                          </button>
                        );
                      })}
                  </div>
                )}

                {msg.warning && (
                  <p className="mt-1 font-mono text-[10px] text-[#ede26a]/70">
                    {msg.warning}
                  </p>
                )}
              </div>
            ))}

            {interimTranscript && (
              <div className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl border border-[#c83e2b]/50 bg-[#c83e2b]/15 px-3 py-2 font-mono text-[11px] text-[#f5f1e8]/85 italic">
                  {interimTranscript}...
                </div>
              </div>
            )}

            {loading && (
              <div className="flex items-center gap-2 font-mono text-[11px] text-[#f5f1e8]/60">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#ede26a]" aria-hidden="true" />
                Drafting answer...
              </div>
            )}

            {setupHint && (
              <p className="rounded-lg border border-[#ede26a]/25 bg-[#ede26a]/10 px-3 py-2 font-mono text-[10px] leading-relaxed text-[#ede26a]/90">
                {setupHint}
              </p>
            )}

            {errorText && (
              <p className="rounded-lg border border-[#c83e2b]/50 bg-[#c83e2b]/15 px-3 py-2 font-mono text-[10px] text-[#f5f1e8]">
                {errorText}
              </p>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Bar with Mic Trigger */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="flex items-center gap-2 border-t border-white/10 bg-black/50 p-3"
          >
            <button
              type="button"
              onClick={toggleMic}
              aria-label={listening ? "Stop listening" : "Ask with microphone"}
              className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition ${
                listening
                  ? "border-[#c83e2b] bg-[#c83e2b] text-white"
                  : "border-white/15 bg-white/[0.05] text-[#f5f1e8] hover:border-[#ede26a]/60 hover:text-[#ede26a]"
              }`}
            >
              {listening ? (
                <MicOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? "Listening..." : "Ask about any project..."}
              disabled={loading}
              className="h-9 flex-1 rounded-full border border-white/15 bg-white/[0.04] px-3.5 text-xs text-[#f5f1e8] placeholder:text-[#f5f1e8]/40 focus:border-[#ede26a]/60 focus:outline-none"
            />

            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send question"
              className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#ede26a] text-[#191715] transition hover:bg-[#f4ea7f] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
