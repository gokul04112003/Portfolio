"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Cpu,
  ExternalLink,
  GitBranch,
  Github,
  Loader2,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import type { ProjectCaseStudy } from "@/data/portfolio";

const ACCENT_MAP = {
  cyan: "border-cyan-400/40 bg-cyan-950/35 text-cyan-200",
  emerald: "border-emerald-400/40 bg-emerald-950/35 text-emerald-200",
  amber: "border-amber-400/40 bg-amber-950/35 text-amber-200",
  violet: "border-violet-400/40 bg-violet-950/35 text-violet-200",
};

interface ProjectDetailModalProps {
  project: ProjectCaseStudy | null;
  onClose: () => void;
  onEdit?: (project: ProjectCaseStudy) => void;
  onDelete?: (projectId: string) => Promise<void>;
}

export function ProjectDetailModal({
  project,
  onClose,
  onEdit,
  onDelete,
}: ProjectDetailModalProps) {
  const [activeNodeIdx, setActiveNodeIdx] = useState(0);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!project) return null;

  const activeNode =
    project.architectureNodes[activeNodeIdx] ?? project.architectureNodes[0];

  const handleConfirmDelete = async () => {
    if (!onDelete) return;
    setDeleteError(null);
    setDeleting(true);
    try {
      await onDelete(project.id);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Unable to delete this project.",
      );
      setDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${project.title} case study`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-lg sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0a0908] text-[#f5f1e8] shadow-2xl"
      >
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded border border-[#ede26a]/40 bg-[#ede26a]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#ede26a]">
              {project.code}
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-[#f5f1e8] sm:text-xl">
                {project.title}
              </h2>
              <p className="text-xs text-[#f5f1e8]/60">{project.categoryLabel}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onEdit && !confirmingDelete && (
              <button
                type="button"
                onClick={() => onEdit(project)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 font-mono text-xs text-[#f5f1e8]/85 transition hover:border-[#ede26a]/50 hover:text-[#ede26a]"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit
              </button>
            )}

            {onDelete && !confirmingDelete && (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 font-mono text-xs text-[#f5f1e8]/75 transition hover:border-[#c83e2b]/60 hover:text-[#f28b7d]"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </button>
            )}

            {confirmingDelete && (
              <div className="flex items-center gap-2 rounded-lg border border-[#c83e2b]/50 bg-[#c83e2b]/15 px-2.5 py-1">
                <span className="font-mono text-[11px] text-[#f5f1e8]">
                  Delete permanently?
                </span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(false)}
                  className="cursor-pointer rounded px-2 py-0.5 font-mono text-[11px] text-[#f5f1e8]/75 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#c83e2b] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white hover:bg-[#d84d3a] disabled:opacity-60"
                >
                  {deleting && <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />}
                  Confirm
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close project modal"
              className="cursor-pointer rounded-lg border border-white/15 p-2 text-[#f5f1e8]/70 transition hover:border-white/40 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-5 sm:p-7">
          {deleteError && (
            <div className="mb-4 rounded-xl border border-[#c83e2b]/50 bg-[#c83e2b]/15 px-4 py-2.5 font-mono text-xs text-[#f5f1e8]">
              {deleteError}
            </div>
          )}

          <div className="grid gap-7 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="overflow-hidden rounded-xl border border-white/15">
                <img
                  src={project.thumbnailUrl}
                  alt={project.title}
                  className="aspect-video w-full object-cover"
                />
              </div>

              {(project.githubUrl || project.liveUrl) && (
                <div className="flex flex-wrap gap-2">
                  {project.githubUrl && (
                    <a
                      href={project.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 font-mono text-xs font-semibold text-[#f5f1e8] transition hover:border-[#ede26a]/60 hover:text-[#ede26a]"
                    >
                      <Github className="h-3.5 w-3.5" aria-hidden="true" />
                      GitHub Repo
                    </a>
                  )}
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#ede26a] px-3 py-2 font-mono text-xs font-semibold text-[#191715] transition hover:bg-[#f4ea7f]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      Live Demo
                    </a>
                  )}
                </div>
              )}

              {project.telemetryMetrics.length > 0 && (
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
                  {project.telemetryMetrics.map((m) => (
                    <div key={`${m.label}-${m.value}`}>
                      <p className="font-mono text-[10px] tracking-wider text-[#f5f1e8]/50 uppercase">
                        {m.label}
                      </p>
                      <p className="mt-0.5 font-mono text-xs font-semibold text-[#ede26a]">
                        {m.value}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {project.techStack.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {project.techStack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded-md border border-white/12 bg-white/[0.04] px-2.5 py-1 font-mono text-xs text-[#f5f1e8]/85"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-6 lg:col-span-7">
              <div>
                <h3 className="font-display text-2xl font-bold text-[#f5f1e8]">
                  {project.subtitle}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#f5f1e8]/80">
                  {project.summary}
                </p>
              </div>

              {/* Architecture Topology */}
              {project.architectureNodes.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
                  <p className="mb-3 flex items-center gap-2 font-mono text-xs font-semibold text-[#ede26a]">
                    <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                    Interactive Execution Topology
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {project.architectureNodes.map((node, idx) => (
                      <React.Fragment key={node.id}>
                        <button
                          type="button"
                          onClick={() => setActiveNodeIdx(idx)}
                          className={`cursor-pointer rounded-lg border px-3 py-2 text-left transition ${
                            ACCENT_MAP[node.accent]
                          } ${activeNodeIdx === idx ? "ring-2 ring-[#ede26a]" : "opacity-80 hover:opacity-100"}`}
                        >
                          <p className="font-mono text-xs font-semibold">{node.label}</p>
                        </button>
                        {idx < project.architectureNodes.length - 1 && (
                          <ArrowRight className="h-4 w-4 text-white/30" aria-hidden="true" />
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                  {activeNode && (
                    <p className="mt-3 flex items-center gap-2 rounded-lg border border-white/10 bg-black/50 px-3 py-2 font-mono text-xs text-[#f5f1e8]/85">
                      <Cpu className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                      <span>
                        <strong className="text-[#ede26a]">{activeNode.label}:</strong>{" "}
                        {activeNode.role}
                      </span>
                    </p>
                  )}
                </div>
              )}

              {/* Engineering Highlights */}
              {project.highlights.length > 0 && (
                <ul className="space-y-2.5 text-sm text-[#f5f1e8]/85">
                  {project.highlights.map((h, i) => (
                    <li key={`${i}-${h}`} className="flex items-start gap-2.5">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ede26a]" />
                      <span className="leading-relaxed">{h}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
