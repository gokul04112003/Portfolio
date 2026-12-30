"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { ChevronLeft, ChevronRight, ArrowUpRight } from "lucide-react";
import type { ProjectCaseStudy } from "@/data/portfolio";

interface CurvedCarousel3DProps {
  projects: ProjectCaseStudy[];
  onOpenProject: (project: ProjectCaseStudy) => void;
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  varying float vBend;
  uniform float uCardOffsetX;
  uniform float uBendStrength;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float worldX = pos.x + uCardOffsetX;
    // Cylindrical wrap: curves smoothly forward toward viewer at outer wings
    float zCurve = (worldX * worldX) * uBendStrength;
    pos.z += zCurve;
    vBend = clamp(abs(worldX) * 0.16, 0.0, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  varying vec2 vUv;
  varying float vBend;
  uniform sampler2D uTexture;
  uniform float uOpacity;
  uniform float uActiveFocus;

  float sdRoundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    // Rounded card mask in UV space
    vec2 centered = vUv - 0.5;
    float dist = sdRoundBox(centered, vec2(0.495, 0.495), 0.045);
    float alpha = 1.0 - smoothstep(-0.004, 0.004, dist);
    if (alpha < 0.01) discard;

    // Chromatic aberration increases along the curved outer wings (matching reference video)
    float chroma = vBend * 0.012;
    vec2 rUv = clamp(vUv + vec2(chroma, 0.0), 0.002, 0.998);
    vec2 bUv = clamp(vUv - vec2(chroma, 0.0), 0.002, 0.998);

    float r = texture2D(uTexture, rUv).r;
    float g = texture2D(uTexture, vUv).g;
    float b = texture2D(uTexture, bUv).b;
    vec3 col = vec3(r, g, b);

    // Slight dim on unfocused neighbor cards + crisp contrast on active center card
    col *= mix(0.84, 1.04, uActiveFocus);

    gl_FragColor = vec4(col, alpha * uOpacity);
  }
`;

function createFallbackCardTexture(proj: ProjectCaseStudy): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 576;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 960, 576);
    grad.addColorStop(0, "#1d1610");
    grad.addColorStop(1, "#0b0907");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 960, 576);

    ctx.strokeStyle = "rgba(237, 226, 106, 0.25)";
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, 904, 520);

    ctx.fillStyle = "#ede26a";
    ctx.font = "600 28px monospace";
    ctx.fillText(proj.code, 64, 104);

    ctx.fillStyle = "#f5f1e8";
    ctx.font = "700 58px sans-serif";
    ctx.fillText(proj.title.slice(0, 22), 64, 290);

    ctx.fillStyle = "rgba(245, 241, 232, 0.65)";
    ctx.font = "400 26px sans-serif";
    ctx.fillText(proj.categoryLabel.slice(0, 40), 64, 344);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function CurvedCarousel3D({ projects, onOpenProject }: CurvedCarousel3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [webglReady, setWebglReady] = useState<boolean>(true);

  const stateRef = useRef({
    targetOffset: 0,
    currentOffset: 0,
    dragging: false,
    dragStartX: 0,
    dragStartOffset: 0,
    dragDistance: 0,
  });

  // Reset index when filter changes
  useEffect(() => {
    setActiveIndex(0);
    stateRef.current.targetOffset = 0;
    stateRef.current.currentOffset = 0;
  }, [projects]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || projects.length === 0) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      setWebglReady(false);
      return;
    }

    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 460;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 50);
    camera.position.set(0, 0, 7.6);

    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    const cardW = 3.25;
    const cardH = 1.92;
    const spacing = 3.65;

    const meshes: {
      mesh: THREE.Mesh;
      material: THREE.ShaderMaterial;
      index: number;
    }[] = [];

    const textures: THREE.Texture[] = [];

    projects.forEach((proj, idx) => {
      const placeholderTex = createFallbackCardTexture(proj);
      textures.push(placeholderTex);

      const geometry = new THREE.PlaneGeometry(cardW, cardH, 28, 8);
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        uniforms: {
          uTexture: { value: placeholderTex },
          uCardOffsetX: { value: idx * spacing },
          uBendStrength: { value: 0.058 },
          uOpacity: { value: 1.0 },
          uActiveFocus: { value: idx === 0 ? 1.0 : 0.0 },
        },
      });

      loader.load(
        proj.thumbnailUrl,
        (loadedTex) => {
          loadedTex.colorSpace = THREE.SRGBColorSpace;
          loadedTex.minFilter = THREE.LinearFilter;
          loadedTex.magFilter = THREE.LinearFilter;
          textures.push(loadedTex);
          material.uniforms.uTexture.value = loadedTex;
        },
        undefined,
        () => {
          // Keep styled fallback canvas texture if remote image fails CORS or 404s
        },
      );

      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);
      meshes.push({ mesh, material, index: idx });
    });

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = entry.contentRect.width;
      const h = entry.contentRect.height;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      // Pull camera slightly back on narrow screens so center card fits reticle cleanly
      camera.position.z = w < 640 ? 9.6 : w < 1024 ? 8.3 : 7.35;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let animId = 0;
    const n = projects.length;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const s = stateRef.current;
      s.currentOffset += (s.targetOffset - s.currentOffset) * 0.11;

      const wrappedCenter = ((Math.round(s.currentOffset) % n) + n) % n;
      setActiveIndex((prev) => (prev !== wrappedCenter ? wrappedCenter : prev));

      meshes.forEach(({ mesh, material, index }) => {
        // Compute shortest cyclic horizontal slot distance so carousel wraps seamlessly
        let rel = index - s.currentOffset;
        if (n > 2) {
          rel = ((((rel + n / 2) % n) + n) % n) - n / 2;
        }
        const x = rel * spacing;
        mesh.position.x = x;
        mesh.position.y = 0;
        const distAbs = Math.abs(rel);
        const focus = Math.max(0, 1 - distAbs * 0.85);
        material.uniforms.uCardOffsetX.value = x;
        material.uniforms.uActiveFocus.value = focus;
        material.uniforms.uOpacity.value = distAbs > 2.4 ? Math.max(0, 1 - (distAbs - 2.4)) : 1;
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      meshes.forEach(({ mesh, material }) => {
        mesh.geometry.dispose();
        material.dispose();
      });
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      container.innerHTML = "";
    };
  }, [projects]);

  const stepCarousel = (delta: number) => {
    stateRef.current.targetOffset = Math.round(stateRef.current.targetOffset) + delta;
  };

  const goToIndex = (targetIdx: number) => {
    const n = projects.length;
    if (n === 0) return;
    const cur = stateRef.current.targetOffset;
    const curMod = ((Math.round(cur) % n) + n) % n;
    let diff = targetIdx - curMod;
    if (n > 2) {
      if (diff > n / 2) diff -= n;
      if (diff < -n / 2) diff += n;
    }
    stateRef.current.targetOffset = Math.round(cur) + diff;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stateRef.current.dragging = true;
    stateRef.current.dragStartX = e.clientX;
    stateRef.current.dragStartOffset = stateRef.current.targetOffset;
    stateRef.current.dragDistance = 0;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stateRef.current.dragging) return;
    const dx = e.clientX - stateRef.current.dragStartX;
    stateRef.current.dragDistance = Math.max(stateRef.current.dragDistance, Math.abs(dx));
    stateRef.current.targetOffset = stateRef.current.dragStartOffset - dx / 260;
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stateRef.current.dragging) return;
    stateRef.current.dragging = false;
    stateRef.current.targetOffset = Math.round(stateRef.current.targetOffset);

    // Treat minimal drag as a click on left/center/right region
    if (stateRef.current.dragDistance < 8) {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      if (relX < 0.3) {
        stepCarousel(-1);
      } else if (relX > 0.7) {
        stepCarousel(1);
      } else if (activeProject) {
        onOpenProject(activeProject);
      }
    }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) > 12) {
      stateRef.current.targetOffset += delta * 0.0022;
      clearTimeout((onWheel as unknown as { _snap?: ReturnType<typeof setTimeout> })._snap);
      (onWheel as unknown as { _snap?: ReturnType<typeof setTimeout> })._snap = setTimeout(() => {
        stateRef.current.targetOffset = Math.round(stateRef.current.targetOffset);
      }, 140);
    }
  };

  const activeProject = projects[activeIndex] ?? projects[0];

  if (!webglReady && activeProject) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-10">
        <button
          type="button"
          onClick={() => onOpenProject(activeProject)}
          className="cursor-pointer overflow-hidden rounded-2xl border border-white/15"
        >
          <img
            src={activeProject.thumbnailUrl}
            alt={activeProject.title}
            className="aspect-video w-full object-cover"
          />
        </button>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => stepCarousel(-1)} className="cursor-pointer rounded-full border border-white/20 p-2 text-white">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="font-display text-2xl font-bold text-[#f5f1e8]">{activeProject.title}</p>
          <button type="button" onClick={() => stepCarousel(1)} className="cursor-pointer rounded-full border border-white/20 p-2 text-white">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex w-full flex-col items-center">
      {/* Interactive 3D Cylindrical Canvas + Center Architectural Crosshair Reticle */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        role="region"
        aria-label="3D curved project carousel"
        className="relative h-[340px] w-full cursor-grab overflow-hidden active:cursor-grabbing sm:h-[420px] lg:h-[460px]"
      >
        <div ref={mountRef} className="h-full w-full" />

        {/* Architectural + Crosshairs Framing the Active Center Card (00:16 - 00:32) */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative h-[185px] w-[300px] sm:h-[210px] sm:w-[352px] lg:h-[264px] lg:w-[448px]">
            <span className="absolute -top-3 -left-3 font-mono text-sm font-light text-[#f5f1e8]/80">+</span>
            <span className="absolute -top-3 -right-3 font-mono text-sm font-light text-[#f5f1e8]/80">+</span>
            <span className="absolute -bottom-3 -left-3 font-mono text-sm font-light text-[#f5f1e8]/80">+</span>
            <span className="absolute -right-3 -bottom-3 font-mono text-sm font-light text-[#f5f1e8]/80">+</span>
          </div>
        </div>

        {/* Subtle Left / Right Carousel Step Arrows */}
        <button
          type="button"
          onClick={() => stepCarousel(-1)}
          aria-label="Previous project"
          className="absolute top-1/2 left-4 z-10 -translate-y-1/2 cursor-pointer rounded-full border border-white/15 bg-black/40 p-2.5 text-[#f5f1e8]/80 backdrop-blur-md transition hover:border-[#ede26a]/60 hover:text-[#ede26a]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => stepCarousel(1)}
          aria-label="Next project"
          className="absolute top-1/2 right-4 z-10 -translate-y-1/2 cursor-pointer rounded-full border border-white/15 bg-black/40 p-2.5 text-[#f5f1e8]/80 backdrop-blur-md transition hover:border-[#ede26a]/60 hover:text-[#ede26a]"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Centered Active Project Metadata + Open Trigger */}
      {activeProject && (
        <div className="mt-2 flex flex-col items-center px-4 text-center">
          <button
            type="button"
            onClick={() => onOpenProject(activeProject)}
            className="group inline-flex cursor-pointer items-center gap-2 font-display text-2xl font-bold tracking-tight text-[#f5f1e8] transition hover:text-[#ede26a] sm:text-3xl"
          >
            {activeProject.title}
            <ArrowUpRight
              className="h-5 w-5 opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
              aria-hidden="true"
            />
          </button>
          <p className="mt-1 font-display text-xs tracking-wide text-[#f5f1e8]/65 sm:text-sm">
            {activeProject.categoryLabel}
          </p>

          {/* Pagination Dots */}
          <div className="mt-5 flex items-center gap-2">
            {projects.map((proj, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  aria-label={`Select ${proj.title}`}
                  className={`h-1.5 cursor-pointer rounded-full transition-all ${
                    isCurrent
                      ? "w-6 bg-[#f5f1e8]"
                      : "w-1.5 bg-[#f5f1e8]/30 hover:bg-[#f5f1e8]/60"
                  }`}
                />
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
