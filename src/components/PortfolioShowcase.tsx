"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Database, Eye, LayoutGrid, Pencil, Plus } from "lucide-react";
import {
  PROFILE,
  type PortfolioFilter,
  type ProjectCaseStudy,
} from "@/data/portfolio";
import type { StorageMode } from "@/lib/projects-store";
import { CurvedCarousel3D } from "@/components/CurvedCarousel3D";

const FILTERS: PortfolioFilter[] = ["All", "Gen AI", "Full-Stack"];

interface PortfolioShowcaseProps {
  projects: ProjectCaseStudy[];
  storageMode: StorageMode;
  onOpenProject: (project: ProjectCaseStudy) => void;
  onAddProject: () => void;
  onEditProject: (project: ProjectCaseStudy) => void;
}

export function PortfolioShowcase({
  projects,
  storageMode,
  onOpenProject,
  onAddProject,
  onEditProject,
}: PortfolioShowcaseProps) {
  const [filter, setFilter] = useState<PortfolioFilter>("All");
  const [viewMode, setViewMode] = useState<"carousel" | "grid">("carousel");
  const gridScrollRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const filteredProjects = useMemo(() => {
    if (filter === "All") return projects;
    return projects.filter((p) => p.filterGroup === filter);
  }, [filter, projects]);

  // Cylindrical top-edge scroll-warp effect for 2-column Grid mode
  useEffect(() => {
    if (viewMode !== "grid") return;
    const scroller = gridScrollRef.current;
    if (!scroller) return;

    const updateWarp = () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const topBoundary = scroller.getBoundingClientRect().top;

      cardRefs.current.forEach((el) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const distFromTop = rect.top - topBoundary;
        if (distFromTop < 110) {
          const t = Math.max(0, Math.min(1, (110 - distFromTop) / 260));
          const rotX = t * 24;
          const scale = 1 - t * 0.06;
          const opacity = Math.max(0.25, 1 - t * 0.65);
          el.style.transform = `perspective(1100px) rotateX(${rotX.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
          el.style.opacity = opacity.toFixed(2);
        } else {
          el.style.transform = "perspective(1100px) rotateX(0deg) scale(1)";
          el.style.opacity = "1";
        }
      });
    };

    updateWarp();
    scroller.addEventListener("scroll", updateWarp, { passive: true });
    window.addEventListener("resize", updateWarp);
    return () => {
      scroller.removeEventListener("scroll", updateWarp);
      window.removeEventListener("resize", updateWarp);
    };
  }, [filteredProjects, viewMode]);

  return (
    <section
      className="relative flex min-h-dvh w-full flex-col overflow-hidden bg-[#120e0a]"
      aria-label="Portfolio showcase"
    >
      {/* Warm Blurred Studio Portrait Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={PROFILE.heroPortraitUrl}
          alt=""
          aria-hidden="true"
          className="h-full w-full scale-110 object-cover opacity-40 blur-2xl saturate-125"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/35 to-black/70" />
      </div>

      <div className="film-grain-overlay crt-vignette pointer-events-none absolute inset-0 z-30" />

      {/* Top Centered Filter Bar + View Mode Switcher + Add New Project */}
      <div className="relative z-20 mx-auto mt-20 flex flex-wrap items-center justify-center gap-3 px-4 sm:mt-20">
        <div
          className="flex flex-wrap items-center gap-1 rounded-full border border-white/15 bg-black/30 px-2 py-1 backdrop-blur-md"
          role="tablist"
          aria-label="Filter projects"
        >
          {FILTERS.map((item) => {
            const active = filter === item;
            const count =
              item === "All"
                ? projects.length
                : projects.filter((p) => p.filterGroup === item).length;
            return (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item)}
                className={`cursor-pointer rounded-full px-3 py-1 font-display text-xs transition sm:text-sm ${
                  active
                    ? "bg-[#f5f1e8]/15 font-semibold text-[#ede26a]"
                    : "text-[#f5f1e8]/70 hover:text-[#f5f1e8]"
                }`}
              >
                {item}
                <span className="ml-1.5 font-mono text-[10px] opacity-60">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 rounded-full border border-white/15 bg-black/30 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setViewMode("carousel")}
            aria-label="Curved 3D carousel view"
            aria-pressed={viewMode === "carousel"}
            className={`cursor-pointer rounded-full p-1.5 transition ${
              viewMode === "carousel"
                ? "bg-[#f5f1e8]/20 text-[#ede26a]"
                : "text-[#f5f1e8]/60 hover:text-[#f5f1e8]"
            }`}
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-label="Two column grid view"
            aria-pressed={viewMode === "grid"}
            className={`cursor-pointer rounded-full p-1.5 transition ${
              viewMode === "grid"
                ? "bg-[#f5f1e8]/20 text-[#ede26a]"
                : "text-[#f5f1e8]/60 hover:text-[#f5f1e8]"
            }`}
          >
            <LayoutGrid className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={onAddProject}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#ede26a] px-4 py-1.5 font-display text-xs font-semibold text-[#191715] shadow-lg transition hover:bg-[#f4ea7f] sm:text-sm"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add a new project
        </button>
      </div>

      {storageMode === "static-fallback" && (
        <div className="relative z-20 mx-auto mt-3 inline-flex items-center gap-2 rounded-full border border-[#ede26a]/30 bg-black/45 px-3 py-1 font-mono text-[10px] text-[#ede26a]/90 backdrop-blur-md">
          <Database className="h-3 w-3" aria-hidden="true" />
          Showing built-in projects — set DATABASE_URL to enable cloud saving
        </div>
      )}

      {/* Main Content Area: Empty State OR Curved 3D Carousel OR 2-Column Scroll Grid */}
      {filteredProjects.length === 0 ? (
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
          <p className="font-display text-2xl font-bold text-[#f5f1e8]">
            No projects in {filter} yet
          </p>
          <p className="mt-2 max-w-md text-sm text-[#f5f1e8]/65">
            Add your first project directly to Neon Postgres and it will appear in both
            this gallery and the AI voice guide immediately.
          </p>
          <button
            type="button"
            onClick={onAddProject}
            className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#ede26a] px-5 py-2.5 font-display text-sm font-semibold text-[#191715] transition hover:bg-[#f4ea7f]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add a new project
          </button>
        </div>
      ) : viewMode === "carousel" ? (
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center pb-10">
          <CurvedCarousel3D projects={filteredProjects} onOpenProject={onOpenProject} />
        </div>
      ) : (
        <div
          ref={gridScrollRef}
          className="relative z-10 mt-6 flex-1 overflow-y-auto px-4 pt-6 pb-24 sm:px-8"
        >
          <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-2">
            {filteredProjects.map((project, idx) => (
              <div
                key={project.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                style={{
                  transformOrigin: "top center",
                  transition: "transform 80ms linear, opacity 80ms linear",
                }}
                className="group relative text-left"
              >
                <button
                  type="button"
                  onClick={() => onOpenProject(project)}
                  className="block w-full cursor-pointer text-left focus:outline-none"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-white/15 bg-black/50 shadow-2xl">
                    <img
                      src={project.thumbnailUrl}
                      alt={project.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                    <span className="absolute top-3 left-3 rounded-md border border-white/15 bg-black/60 px-2 py-0.5 font-mono text-[10px] text-[#ede26a] backdrop-blur-md">
                      {project.code}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3 px-0.5">
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#f5f1e8] transition-colors group-hover:text-[#ede26a] sm:text-lg">
                        {project.title}
                      </h3>
                      <p className="text-xs text-[#f5f1e8]/60">{project.categoryLabel}</p>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 text-[#f5f1e8]/50 transition-transform group-hover:translate-x-1 group-hover:text-[#ede26a]"
                      aria-hidden="true"
                    />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onEditProject(project)}
                  aria-label={`Edit ${project.title}`}
                  className="absolute top-3 right-3 z-10 inline-flex cursor-pointer items-center gap-1 rounded-md border border-white/15 bg-black/65 px-2.5 py-1 font-mono text-[10px] text-[#f5f1e8]/85 opacity-0 backdrop-blur-md transition group-hover:opacity-100 hover:border-[#ede26a]/60 hover:text-[#ede26a] focus:opacity-100"
                >
                  <Pencil className="h-3 w-3" aria-hidden="true" />
                  Edit
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
