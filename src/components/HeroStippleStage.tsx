"use client";

import React, { useEffect, useRef, useState } from "react";
import { PROFILE } from "@/data/portfolio";
import { renderStippleToCanvas } from "@/lib/stippleDither";

interface HeroStippleStageProps {
  skipIntro?: boolean;
  onEnterPortfolio: () => void;
}

interface BrushStroke {
  x: number;
  y: number;
  radius: number;
  bornAt: number;
}

interface IntroParticle {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  size: number;
  delay: number;
}

export function HeroStippleStage({
  skipIntro = false,
  onEnterPortfolio,
}: HeroStippleStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stippleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const revealCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const strokesRef = useRef<BrushStroke[]>([]);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const wheelAccumRef = useRef<number>(0);

  const [introProgress, setIntroProgress] = useState<number>(skipIntro ? 1 : 0);
  const [imageReady, setImageReady] = useState<boolean>(false);

  // Load portrait image once
  useEffect(() => {
    const img = new Image();
    img.src = PROFILE.heroPortraitUrl;
    img.onload = () => {
      imgRef.current = img;
      setImageReady(true);
    };
  }, []);

  // Intro particle-to-portrait transition timer
  useEffect(() => {
    if (skipIntro || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setIntroProgress(1);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const duration = 2600;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setIntroProgress(t);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [skipIntro]);

  // Render stipple canvas + interactive cursor brush reveal canvas + intro particle swarm
  useEffect(() => {
    const container = containerRef.current;
    const stippleCanvas = stippleCanvasRef.current;
    const revealCanvas = revealCanvasRef.current;
    if (!container || !stippleCanvas || !revealCanvas) return;

    let particles: IntroParticle[] = [];
    let w = container.clientWidth || window.innerWidth;
    let h = container.clientHeight || window.innerHeight;

    const rebuildBuffers = () => {
      w = container.clientWidth || window.innerWidth;
      h = container.clientHeight || window.innerHeight;
      revealCanvas.width = w;
      revealCanvas.height = h;

      // Render crisp stipple portrait at balanced internal resolution for sharp dither grain
      const scale = Math.min(1, 1100 / Math.max(w, 1));
      const sw = Math.max(320, Math.round(w * scale));
      const sh = Math.max(200, Math.round(h * scale));

      if (imgRef.current) {
        renderStippleToCanvas(imgRef.current, stippleCanvas, sw, sh, {
          backgroundColor: "#0e0c0a",
          dotColor: [236, 224, 198],
          brightDotsOnDark: true,
          cropMode: "full",
          density: 1.15,
        });
      }

      // Build intro convergence particles around center portrait silhouette
      const pCount = 3400;
      particles = Array.from({ length: pCount }, (_, i) => {
        const angle = (i * 2.39996) % (Math.PI * 2);
        const rad = Math.sqrt((i % pCount) / pCount);
        const scatterR = Math.max(w, h) * (0.25 + (i % 17) * 0.03);
        const sx = w * 0.5 + Math.cos(angle * 3.1) * scatterR;
        const sy = h * 0.5 + Math.sin(angle * 2.7) * scatterR;
        const tx = w * 0.5 + Math.cos(angle) * rad * (w * 0.36);
        const ty = h * 0.54 + Math.sin(angle) * rad * (h * 0.44);
        return {
          sx,
          sy,
          tx,
          ty,
          size: (i % 5 === 0 ? 2.2 : 1.25),
          delay: (i % 20) * 0.015,
        };
      });
    };

    rebuildBuffers();
    const ro = new ResizeObserver(rebuildBuffers);
    ro.observe(container);

    let animId = 0;
    const drawFrame = (now: number) => {
      animId = requestAnimationFrame(drawFrame);
      const ctx = revealCanvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, w, h);

      // Keep active brush trail alive for 1.35s
      const lifetime = 1350;
      strokesRef.current = strokesRef.current.filter((s) => now - s.bornAt < lifetime);

      // Draw photo over stipple base when image ready & intro past 0.58
      const photoAlpha =
        introProgress >= 1 ? 1 : Math.max(0, Math.min(1, (introProgress - 0.52) / 0.42));

      if (imgRef.current && photoAlpha > 0) {
        const img = imgRef.current;
        const iw = img.naturalWidth || img.width;
        const ih = img.naturalHeight || img.height;
        const srcAspect = iw / ih;
        const dstAspect = w / h;
        let dw = w;
        let dh = h;
        let dx = 0;
        let dy = 0;
        if (srcAspect > dstAspect) {
          dh = h;
          dw = h * srcAspect;
          dx = (w - dw) * 0.5;
        } else {
          dw = w;
          dh = w / srcAspect;
          dy = (h - dh) * 0.42;
        }

        ctx.save();
        ctx.globalAlpha = photoAlpha;
        ctx.drawImage(img, dx, dy, dw, dh);

        // Soft warm tungsten studio contrast grade
        const grad = ctx.createRadialGradient(
          w * 0.5,
          h * 0.45,
          Math.min(w, h) * 0.15,
          w * 0.5,
          h * 0.5,
          Math.max(w, h) * 0.72,
        );
        grad.addColorStop(0, "rgba(0, 0, 0, 0)");
        grad.addColorStop(1, "rgba(8, 6, 4, 0.55)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Brush-erase strokes to expose stipple dither layer beneath cursor trail
        if (strokesRef.current.length > 0) {
          ctx.globalCompositeOperation = "destination-out";
          for (const stroke of strokesRef.current) {
            const age = (now - stroke.bornAt) / lifetime;
            const alpha = Math.pow(1 - age, 1.4);
            const r = stroke.radius * (0.9 + age * 0.25);
            const brushGrad = ctx.createRadialGradient(
              stroke.x,
              stroke.y,
              r * 0.25,
              stroke.x,
              stroke.y,
              r,
            );
            brushGrad.addColorStop(0, `rgba(0,0,0,${alpha})`);
            brushGrad.addColorStop(0.65, `rgba(0,0,0,${alpha * 0.75})`);
            brushGrad.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = brushGrad;
            ctx.beginPath();
            ctx.arc(stroke.x, stroke.y, r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Draw intro assembling stipple swarm before full portrait lock
      if (introProgress < 0.98) {
        ctx.save();
        const fadeOut = introProgress > 0.72 ? Math.max(0, 1 - (introProgress - 0.72) / 0.26) : 1;
        for (const p of particles) {
          const localT = Math.max(0, Math.min(1, (introProgress - p.delay) / 0.7));
          const eased = 1 - Math.pow(1 - localT, 3);
          const px = p.sx + (p.tx - p.sx) * eased;
          const py = p.sy + (p.ty - p.sy) * eased;
          ctx.fillStyle = `rgba(242, 234, 218, ${(0.2 + eased * 0.6) * fadeOut})`;
          ctx.fillRect(px, py, p.size, p.size);
        }
        ctx.restore();
      }
    };

    animId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, [imageReady, introProgress]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();

    const prev = lastPointerRef.current;
    if (prev) {
      const dist = Math.hypot(x - prev.x, y - prev.y);
      const steps = Math.max(1, Math.min(12, Math.floor(dist / 16)));
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        strokesRef.current.push({
          x: prev.x + (x - prev.x) * t,
          y: prev.y + (y - prev.y) * t,
          radius: 68 + Math.min(28, dist * 0.35),
          bornAt: now,
        });
      }
    } else {
      strokesRef.current.push({ x, y, radius: 74, bornAt: now });
    }
    lastPointerRef.current = { x, y };
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY > 0) {
      wheelAccumRef.current += e.deltaY;
      if (wheelAccumRef.current > 110) {
        wheelAccumRef.current = 0;
        onEnterPortfolio();
      }
    } else {
      wheelAccumRef.current = 0;
    }
  };

  const introOverlayOpacity =
    introProgress < 0.56 ? 1 : Math.max(0, 1 - (introProgress - 0.56) / 0.24);
  const heroTextOpacity =
    introProgress >= 1 ? 1 : Math.max(0, Math.min(1, (introProgress - 0.62) / 0.34));

  return (
    <section
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => {
        lastPointerRef.current = null;
      }}
      onWheel={handleWheel}
      className="relative h-dvh w-full overflow-hidden bg-[#0d0b09] select-none"
      aria-label="Hero showcase"
    >
      {/* Base Layer: Procedural Stipple Portrait */}
      <canvas
        ref={stippleCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />

      {/* Top Layer: Portrait Photo Masked by Interactive Cursor Brush + Intro Swarm */}
      <canvas
        ref={revealCanvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Subtle Film Grain + CRT Vignette */}
      <div className="film-grain-overlay crt-vignette pointer-events-none absolute inset-0" />

      {/* Intro Opening Brand Title (00:00 - 00:03) */}
      {introOverlayOpacity > 0.01 && (
        <div
          style={{ opacity: introOverlayOpacity }}
          className="pointer-events-none absolute inset-0 flex items-center justify-start px-8 sm:px-20"
        >
          <p className="font-display text-4xl font-bold tracking-tight text-[#f5f1e8] sm:text-6xl">
            {PROFILE.name}
          </p>
        </div>
      )}

      {/* Split Butter-Yellow Hero Typography Straddling the Portrait (00:04 - 00:13) */}
      <div
        style={{ opacity: heroTextOpacity }}
        className="pointer-events-none absolute inset-0 flex items-center justify-between px-6 transition-opacity duration-300 sm:px-14 lg:px-24"
      >
        <h1 className="font-display text-3xl font-bold tracking-tight text-[#ede26a] drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)] sm:text-5xl lg:text-6xl">
          {PROFILE.heroLeftWord}
        </h1>
        <span className="font-display text-3xl font-bold tracking-tight text-[#ede26a] drop-shadow-[0_4px_24px_rgba(0,0,0,0.65)] sm:text-5xl lg:text-6xl">
          {PROFILE.heroRightWord}
        </span>
      </div>

      {/* Bottom Interactive Prompt */}
      <div
        style={{ opacity: heroTextOpacity }}
        className="absolute inset-x-0 bottom-7 flex flex-col items-center justify-center gap-1.5"
      >
        <button
          type="button"
          onClick={onEnterPortfolio}
          className="animate-gentle-bob cursor-pointer rounded-full px-4 py-1.5 font-display text-xs font-medium tracking-wide text-[#f5f1e8]/85 transition hover:text-[#ede26a] sm:text-sm"
        >
          Scroll to view Portfolio
        </button>
        <span className="font-mono text-[10px] tracking-widest text-[#f5f1e8]/45 uppercase">
          Move cursor over portrait to reveal stipple layer
        </span>
      </div>
    </section>
  );
}
