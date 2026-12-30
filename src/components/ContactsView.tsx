"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, ExternalLink } from "lucide-react";
import { PROFILE } from "@/data/portfolio";
import { renderStippleToCanvas } from "@/lib/stippleDither";

const REPLY_PLACEHOLDERS = [
  "gokulrajgunashekaran@gmail.com",
  "+91 8072750055",
  "github.com/gokul04112003",
  "linkedin.com/in/gokul-raj-323a92256",
];

export function ContactsView() {
  const eyesCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [clock, setClock] = useState<string>("--:--:--");
  const [placeholderIdx, setPlaceholderIdx] = useState<number>(0);

  const [name, setName] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [message, setMessage] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Live local time ticker (01:14 - 01:22)
  useEffect(() => {
    const updateClock = () => {
      setClock(
        new Date().toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        }),
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  // Cycling "Reply to" contact hints (01:15 - 01:22)
  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % REPLY_PLACEHOLDERS.length);
    }, 2400);
    return () => clearInterval(interval);
  }, []);

  // Render stippled eyes strip behind top edge (01:14 - 01:22)
  useEffect(() => {
    const canvas = eyesCanvasRef.current;
    if (!canvas) return;
    const img = new Image();
    img.src = PROFILE.photoUrl;
    img.onload = () => {
      renderStippleToCanvas(img, canvas, 680, 220, {
        backgroundColor: "#eae4da",
        dotColor: [25, 23, 21],
        brightDotsOnDark: false,
        cropMode: "eyes",
        density: 1.05,
        bottomFade: 0.2,
      });
    };
  }, []);

  const whatsappUrl = useMemo(() => {
    const digits = PROFILE.phone.replace(/\D/g, "");
    const cleanName = name.trim();
    const cleanReply = replyTo.trim();
    const cleanMessage = message.trim();
    const lines = [
      `Hi ${PROFILE.name},`,
      `Name: ${cleanName || "Visitor"}`,
      ...(cleanReply ? [`Reply to: ${cleanReply}`] : []),
      `Message: ${cleanMessage}`,
    ];
    return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join("\n"))}`;
  }, [message, name, replyTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanMessage = message.trim();

    if (!cleanName || !cleanMessage) {
      setSubmitted(false);
      setErrorText("Please enter both your name and message before continuing to WhatsApp.");
      return;
    }

    setErrorText(null);
    setSubmitted(true);
    try {
      await navigator.clipboard.writeText(
        `Name: ${cleanName}${replyTo.trim() ? `\nReply to: ${replyTo.trim()}` : ""}\nMessage: ${cleanMessage}`,
      );
    } catch {
      // Clipboard optional
    }
    window.location.assign(whatsappUrl);
  };

  return (
    <section
      className="relative flex min-h-dvh w-full flex-col justify-between bg-[#eae4da] px-6 pt-24 pb-8 text-[#191715] sm:px-12"
      aria-label="Contact Gokulraj G"
    >
      <div className="crt-vignette-cream pointer-events-none fixed inset-0 z-30" />

      {/* Top Architectural Header Strip + Stippled Eyes Portrait */}
      <div className="relative mx-auto w-full max-w-5xl">
        <div className="pointer-events-none mx-auto flex max-w-lg justify-center overflow-hidden opacity-85">
          <canvas
            ref={eyesCanvasRef}
            aria-hidden="true"
            className="h-24 w-auto object-cover sm:h-32"
          />
        </div>

        <div className="relative flex items-center justify-between border-b border-[#191715]/20 py-2 font-mono text-xs text-[#191715]/75">
          <span className="inline-flex items-center gap-2">
            <span className="text-[#191715]/40">+</span>
            {PROFILE.location}
          </span>
          <span className="inline-flex items-center gap-2">
            {clock}
            <span className="text-[#191715]/40">+</span>
          </span>
        </div>

        {/* Giant Terracotta Social / Contact Links Row (01:14 - 01:22) */}
        <nav
          aria-label="Direct contact links"
          className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 sm:gap-x-12"
        >
          {[
            { label: "GitHub", href: PROFILE.github, external: true },
            { label: "LinkedIn", href: PROFILE.linkedin, external: true },
            { label: "Email", href: `mailto:${PROFILE.email}`, external: false },
            { label: "Resume", href: PROFILE.resumePdfUrl, external: true },
          ].map((link) => (
            <a
              key={link.label}
              href={link.href}
              target={link.external ? "_blank" : undefined}
              rel={link.external ? "noopener noreferrer" : undefined}
              className="font-display text-3xl font-bold tracking-tight text-[#c83e2b] underline-offset-8 transition hover:underline sm:text-5xl lg:text-6xl"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Architectural Contact Form */}
        <form onSubmit={handleSubmit} className="mx-auto mt-10 max-w-4xl">
          <div className="relative grid border-t border-b border-[#191715]/20 sm:grid-cols-2">
            <span className="pointer-events-none absolute -top-2.5 -left-1 font-mono text-xs text-[#191715]/50">+</span>
            <span className="pointer-events-none absolute -top-2.5 -right-1 font-mono text-xs text-[#191715]/50">+</span>

            <label className="flex items-center gap-3 border-b border-[#191715]/15 py-3.5 sm:border-r sm:border-b-0 sm:pr-5">
              <span className="font-display text-sm font-medium text-[#191715]/75">Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errorText) setErrorText(null);
                }}
                placeholder="Your name"
                className="w-full bg-transparent text-sm text-[#191715] placeholder:text-[#191715]/35 focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-3 py-3.5 sm:pl-5">
              <span className="shrink-0 font-display text-sm font-medium text-[#191715]/75">
                Reply to
              </span>
              <input
                type="text"
                value={replyTo}
                onChange={(e) => setReplyTo(e.target.value)}
                placeholder={REPLY_PLACEHOLDERS[placeholderIdx]}
                className="w-full bg-transparent font-mono text-xs text-[#191715] placeholder:text-[#191715]/45 focus:outline-none"
              />
            </label>
          </div>

          <div className="relative border-b border-[#191715]/20 py-4">
            <span className="pointer-events-none absolute -bottom-2.5 -left-1 font-mono text-xs text-[#191715]/50">+</span>
            <span className="pointer-events-none absolute -bottom-2.5 -right-1 font-mono text-xs text-[#191715]/50">+</span>

            <label htmlFor="project-brief" className="sr-only">
              Tell me about your project or role
            </label>
            <textarea
              id="project-brief"
              rows={4}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (errorText) setErrorText(null);
              }}
              placeholder="Tell me about your project or engineering role..."
              className="w-full resize-none bg-transparent text-sm text-[#191715] placeholder:text-[#191715]/45 focus:outline-none"
            />
          </div>

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="submit"
              className="w-full cursor-pointer rounded-md bg-[#191715] py-4 font-display text-sm font-semibold text-[#eae4da] transition hover:bg-[#c83e2b]"
            >
              Get in touch
            </button>

            {errorText && (
              <p className="inline-flex items-center justify-center gap-2 font-mono text-xs text-[#c83e2b]">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                {errorText}
              </p>
            )}

            {submitted && (
              <p className="flex flex-wrap items-center justify-center gap-2 font-mono text-xs text-[#191715]/85">
                <CheckCircle2 className="h-4 w-4 text-[#c83e2b]" aria-hidden="true" />
                <span>Redirecting to WhatsApp ({PROFILE.phone}) with your name &amp; message...</span>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#c83e2b] underline underline-offset-2"
                >
                  Open WhatsApp
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </p>
            )}
          </div>
        </form>
      </div>

      {/* Editorial Footer */}
      <footer className="mx-auto mt-14 flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 border-t border-[#191715]/12 pt-4 font-mono text-[11px] text-[#191715]/60">
        <p>© 2026 {PROFILE.name}. Software, Python &amp; Gen AI Engineer.</p>
        <p>
          {PROFILE.email} · {PROFILE.phone}
        </p>
      </footer>
    </section>
  );
}
