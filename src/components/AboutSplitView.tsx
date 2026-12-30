"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { FileDown } from "lucide-react";
import {
  CERTIFICATIONS,
  PRINCIPLES,
  PROFILE,
  WHAT_I_DO,
  type ProjectCaseStudy,
} from "@/data/portfolio";
import { renderStippleToCanvas } from "@/lib/stippleDither";

interface AboutSplitViewProps {
  projects: ProjectCaseStudy[];
  onLeaveRequest: () => void;
}

interface BrushStroke {
  x: number;
  y: number;
  radius: number;
  bornAt: number;
}

interface SplitGeometry {
  w: number;
  h: number;
  rightW: number;
  seamSrcX: number;
  iw: number;
  ih: number;
  scale: number;
  sharedY: number;
}

function computeSplitGeometry(
  img: HTMLImageElement,
  leftW: number,
  leftH: number,
  rightW: number,
): SplitGeometry {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  // Exact horizontal midline along Gokulraj's nose bridge and philtrum in gokulraj.jpg
  const seamSrcX = Math.round(iw * 0.488);

  // Use one shared scale & Y offset so both halves align pixel-for-pixel at the center seam
  const scale = Math.max((leftH * 1.08) / ih, (Math.max(leftW, rightW) * 1.04) / (iw * 0.5));
  const fullH = ih * scale;
  const sharedY = (leftH - fullH) * 0.22;

  return {
    w: leftW,
    h: leftH,
    rightW,
    seamSrcX,
    iw,
    ih,
    scale,
    sharedY,
  };
}

export function AboutSplitView({ projects, onLeaveRequest }: AboutSplitViewProps) {
  const aboutNumbers = useMemo(() => {
    const genAiCount = projects.filter((p) => p.filterGroup === "Gen AI").length;
    return [
      { value: String(projects.length), label: "real engineering projects built", size: "lg" as const },
      { value: String(genAiCount), label: "Gen AI & ML systems shipped", size: "md" as const },
      { value: String(CERTIFICATIONS.length), label: "verified industry certifications", size: "md" as const },
      { value: PROFILE.education.cgpa, label: "B.E. CSE academic CGPA", size: "sm" as const },
    ];
  }, [projects]);
  const leftPaneRef = useRef<HTMLDivElement | null>(null);
  const rightPaneRef = useRef<HTMLDivElement | null>(null);
  const leftStippleRef = useRef<HTMLCanvasElement | null>(null);
  const leftPhotoRef = useRef<HTMLCanvasElement | null>(null);
  const rightStippleRef = useRef<HTMLCanvasElement | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const geomRef = useRef<SplitGeometry | null>(null);
  const strokesRef = useRef<BrushStroke[]>([]);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const [imgReady, setImgReady] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.src = PROFILE.photoUrl;
    img.onload = () => {
      imgRef.current = img;
      setImgReady(true);
    };
  }, []);

  // Render pixel-aligned split portrait across left (photo + interactive stipple brush) & right (cream stipple)
  useEffect(() => {
    const leftPane = leftPaneRef.current;
    const rightPane = rightPaneRef.current;
    const leftStipple = leftStippleRef.current;
    const leftPhoto = leftPhotoRef.current;
    const rightStipple = rightStippleRef.current;
    if (
      !leftPane ||
      !rightPane ||
      !leftStipple ||
      !leftPhoto ||
      !rightStipple ||
      !imgReady ||
      !imgRef.current
    ) {
      return;
    }

    const img = imgRef.current;

    const rebuild = () => {
      const leftW = Math.max(1, Math.round(leftPane.clientWidth));
      const leftH = Math.max(1, Math.round(leftPane.clientHeight));
      const rightW = Math.max(1, Math.round(rightPane.clientWidth));

      const g = computeSplitGeometry(img, leftW, leftH, rightW);
      geomRef.current = g;

      leftPhoto.width = leftW;
      leftPhoto.height = leftH;

      const leftSrcW = g.seamSrcX;
      const leftDrawW = leftSrcW * g.scale;
      const fullH = g.ih * g.scale;

      // Left half stipple (aligned flush right at x = leftW)
      renderStippleToCanvas(img, leftStipple, leftW, leftH, {
        backgroundColor: "#eae4da",
        dotColor: [34, 30, 27],
        brightDotsOnDark: false,
        density: 1.05,
        explicitRects: {
          sx: 0,
          sy: 0,
          sw: leftSrcW,
          sh: g.ih,
          dx: leftW - leftDrawW,
          dy: g.sharedY,
          dw: leftDrawW,
          dh: fullH,
        },
      });

      // Right half stipple (aligned flush left at x = 0, exact same scale & sharedY & height = leftH)
      const rightSrcW = g.iw - g.seamSrcX;
      const rightDrawW = rightSrcW * g.scale;
      renderStippleToCanvas(img, rightStipple, rightW, leftH, {
        backgroundColor: "#eae4da",
        dotColor: [68, 60, 52],
        brightDotsOnDark: false,
        density: 0.85,
        bottomFade: 0.14,
        explicitRects: {
          sx: g.seamSrcX,
          sy: 0,
          sw: rightSrcW,
          sh: g.ih,
          dx: 0,
          dy: g.sharedY,
          dw: rightDrawW,
          dh: fullH,
        },
      });
    };

    rebuild();
    const ro = new ResizeObserver(rebuild);
    ro.observe(leftPane);
    ro.observe(rightPane);

    let animId = 0;
    const drawLeft = (now: number) => {
      animId = requestAnimationFrame(drawLeft);
      const ctx = leftPhoto.getContext("2d");
      const g = geomRef.current;
      if (!ctx || !g) return;

      const lifetime = 1350;
      strokesRef.current = strokesRef.current.filter((s) => now - s.bornAt < lifetime);

      ctx.clearRect(0, 0, g.w, g.h);

      const leftSrcW = g.seamSrcX;
      const leftDrawW = leftSrcW * g.scale;
      const fullH = g.ih * g.scale;
      const dx = g.w - leftDrawW;

      ctx.save();
      ctx.fillStyle = "#eae4da";
      ctx.fillRect(0, 0, g.w, g.h);

      // Draw exact same left-half slice as leftStipple so face and stipple never shift
      ctx.drawImage(img, 0, 0, leftSrcW, g.ih, dx, g.sharedY, leftDrawW, fullH);

      // Subtle warm cream tint matching right side paper tone
      ctx.fillStyle = "rgba(196, 154, 108, 0.10)";
      ctx.fillRect(0, 0, g.w, g.h);

      if (strokesRef.current.length > 0) {
        ctx.globalCompositeOperation = "destination-out";
        for (const stroke of strokesRef.current) {
          const age = (now - stroke.bornAt) / lifetime;
          const alpha = Math.pow(1 - age, 1.35);
          const r = stroke.radius * (0.9 + age * 0.25);
          const grad = ctx.createRadialGradient(stroke.x, stroke.y, r * 0.2, stroke.x, stroke.y, r);
          grad.addColorStop(0, `rgba(0,0,0,${alpha})`);
          grad.addColorStop(0.65, `rgba(0,0,0,${alpha * 0.72})`);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(stroke.x, stroke.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    animId = requestAnimationFrame(drawLeft);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, [imgReady]);

  const handleLeftMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();
    const prev = lastPointerRef.current;

    if (prev) {
      const dist = Math.hypot(x - prev.x, y - prev.y);
      const steps = Math.max(1, Math.min(10, Math.floor(dist / 16)));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        strokesRef.current.push({
          x: prev.x + (x - prev.x) * t,
          y: prev.y + (y - prev.y) * t,
          radius: 72,
          bornAt: now,
        });
      }
    } else {
      strokesRef.current.push({ x, y, radius: 74, bornAt: now });
    }
    lastPointerRef.current = { x, y };
  };

  return (
    <section
      className="relative min-h-dvh w-full bg-[#eae4da] text-[#191715]"
      aria-label="About Gokulraj G"
    >
      <div className="crt-vignette-cream pointer-events-none fixed inset-0 z-30" />

      <div className="grid min-h-dvh md:grid-cols-2">
        {/* Left Sticky 50%: Interactive Photo / Stipple Cursor Brush Reveal */}
        <div
          ref={leftPaneRef}
          onPointerMove={handleLeftMove}
          onPointerLeave={() => {
            lastPointerRef.current = null;
          }}
          className="relative h-[56vh] w-full overflow-hidden border-b border-[#191715]/10 md:sticky md:top-0 md:h-dvh md:border-b-0"
        >
          <canvas
            ref={leftStippleRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <canvas
            ref={leftPhotoRef}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <span className="pointer-events-none absolute bottom-4 left-5 rounded-full bg-[#191715]/75 px-3 py-1 font-mono text-[10px] tracking-wider text-[#eae4da] backdrop-blur-sm">
            Move cursor to reveal stipple dither
          </span>
        </div>

        {/* Right Editorial Column on Warm Cream Paper + Pixel-Aligned Right-Half Stipple Backdrop */}
        <div
          ref={rightPaneRef}
          className="relative overflow-hidden bg-[#eae4da] px-6 pt-24 pb-20 sm:px-10 lg:px-14 lg:pt-28"
        >
          {/* Procedural Right-Half Stipple Face Continuation (aligned pixel-for-pixel at x=0, height=100dvh) */}
          <canvas
            ref={rightStippleRef}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 h-dvh w-full opacity-40"
          />

          <div className="relative z-10 max-w-xl space-y-16">
            {/* Opening Statement */}
            <div>
              <h1 className="font-display text-5xl leading-[0.98] font-bold tracking-tight text-[#c83e2b] sm:text-6xl lg:text-[68px]">
                Making the
                <br />
                complex clear
              </h1>
              <p className="mt-6 rounded-xl bg-[#eae4da]/55 p-3 text-sm leading-relaxed text-[#191715] backdrop-blur-[2px] sm:p-0 sm:bg-transparent sm:text-[15px] sm:backdrop-blur-none">
                {PROFILE.objective}
              </p>
            </div>

            {/* Architectural Divider + */}
            <div className="relative border-t border-[#191715]/20 pt-10">
              <span className="absolute -top-2.5 -left-1 font-mono text-xs text-[#191715]/60">+</span>
              <span className="absolute -top-2.5 -right-1 font-mono text-xs text-[#191715]/60">+</span>

              <p className="font-mono text-xs tracking-wider text-[#191715]/65">Numbers</p>
              <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-8">
                {aboutNumbers.map((item, idx) => (
                  <div
                    key={item.label}
                    className={idx % 2 === 1 ? "sm:pt-6" : ""}
                  >
                    <p
                      className={`font-display font-bold tracking-tight text-[#c83e2b] ${
                        item.size === "lg"
                          ? "text-6xl sm:text-7xl"
                          : item.size === "md"
                            ? "text-5xl sm:text-6xl"
                            : "text-4xl sm:text-5xl"
                      }`}
                    >
                      {item.value}
                    </p>
                    <p className="mt-1 max-w-[16ch] text-xs font-medium leading-snug text-[#191715]/80">
                      {item.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* What I Do */}
            <div className="relative border-t border-[#191715]/20 pt-10">
              <span className="absolute -top-2.5 -left-1 font-mono text-xs text-[#191715]/60">+</span>
              <span className="absolute -top-2.5 -right-1 font-mono text-xs text-[#191715]/60">+</span>

              <p className="font-mono text-xs tracking-wider text-[#191715]/65">What I do</p>
              <div className="mt-6 grid gap-8 sm:grid-cols-2">
                {WHAT_I_DO.map((block) => (
                  <div key={block.num}>
                    <p className="font-mono text-xs text-[#191715]/50">{block.num}</p>
                    <h2 className="mt-1 font-display text-xl font-bold text-[#c83e2b]">
                      {block.title}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-[#191715]/85 sm:text-[13px]">
                      {block.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Education & Verified Credentials */}
            <div className="relative border-t border-[#191715]/20 pt-10">
              <span className="absolute -top-2.5 -left-1 font-mono text-xs text-[#191715]/60">+</span>
              <span className="absolute -top-2.5 -right-1 font-mono text-xs text-[#191715]/60">+</span>

              <p className="font-mono text-xs tracking-wider text-[#191715]/65">
                Education &amp; Credentials
              </p>
              <div className="mt-4 rounded-xl border border-[#191715]/15 bg-[#e2dbd0] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-[#191715]">
                    {PROFILE.education.degree}
                  </h3>
                  <span className="font-mono text-xs font-semibold text-[#c83e2b]">
                    CGPA {PROFILE.education.cgpa}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#191715]/75">
                  {PROFILE.education.institution} · {PROFILE.education.years}
                </p>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {CERTIFICATIONS.map((cert) => (
                  <div
                    key={cert.title}
                    className="border-b border-[#191715]/12 pb-2"
                  >
                    <p className="text-xs font-semibold text-[#191715]">{cert.title}</p>
                    <p className="font-mono text-[11px] text-[#191715]/65">
                      {cert.issuer}
                      {cert.date ? ` · ${cert.date}` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Principles + Closing CTA */}
            <div className="relative space-y-6 border-t border-[#191715]/20 pt-10">
              <span className="absolute -top-2.5 -left-1 font-mono text-xs text-[#191715]/60">+</span>
              <span className="absolute -top-2.5 -right-1 font-mono text-xs text-[#191715]/60">+</span>

              {PRINCIPLES.map((p) => (
                <div key={p.num} className="border-b border-[#191715]/15 pb-5">
                  <p className="font-mono text-xs text-[#191715]/50">{p.num}</p>
                  <h3 className="mt-1 font-display text-2xl font-bold text-[#c83e2b]">
                    {p.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#191715]/85 sm:text-[13px]">
                    {p.desc}
                  </p>
                </div>
              ))}

              <div className="pt-4">
                <h2 className="font-display text-3xl leading-tight font-bold tracking-tight text-[#c83e2b] sm:text-4xl">
                  Something complex?
                  <br />
                  Let&apos;s make it clear.
                </h2>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onLeaveRequest}
                    className="w-full cursor-pointer rounded-md bg-[#191715] px-6 py-3.5 font-display text-sm font-semibold text-[#eae4da] transition hover:bg-[#c83e2b] sm:w-auto sm:min-w-[240px]"
                  >
                    Leave a request
                  </button>
                  <a
                    href={PROFILE.resumePdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-md border border-[#191715]/30 px-5 py-3.5 font-display text-sm font-semibold text-[#191715] transition hover:border-[#191715]"
                  >
                    <FileDown className="h-4 w-4" aria-hidden="true" />
                    Resume PDF
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
