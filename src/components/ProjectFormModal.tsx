"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  ArchitectureAccent,
  ArchitectureNode,
  PortfolioFilter,
  ProjectCaseStudy,
  TelemetryMetric,
} from "@/data/portfolio";
import { DEFAULT_PROJECT_THUMBNAIL } from "@/lib/validation";

type ProjectGroup = Exclude<PortfolioFilter, "All">;

interface ProjectFormModalProps {
  mode: "create" | "edit";
  initialProject?: ProjectCaseStudy | null;
  suggestedCode: string;
  onClose: () => void;
  onSaved: (project: ProjectCaseStudy) => void;
}

const ACCENT_OPTIONS: ArchitectureAccent[] = ["cyan", "emerald", "amber", "violet"];

export function ProjectFormModal({
  mode,
  initialProject,
  suggestedCode,
  onClose,
  onSaved,
}: ProjectFormModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [title, setTitle] = useState(initialProject?.title ?? "");
  const [code, setCode] = useState(initialProject?.code ?? suggestedCode);
  const [filterGroup, setFilterGroup] = useState<ProjectGroup>(
    initialProject?.filterGroup ?? "Gen AI",
  );
  const [categoryLabel, setCategoryLabel] = useState(
    initialProject?.categoryLabel ?? "",
  );
  const [subtitle, setSubtitle] = useState(initialProject?.subtitle ?? "");
  const [summary, setSummary] = useState(initialProject?.summary ?? "");
  const [thumbnailUrl, setThumbnailUrl] = useState(
    initialProject?.thumbnailUrl ?? "",
  );
  const [githubUrl, setGithubUrl] = useState(initialProject?.githubUrl ?? "");
  const [liveUrl, setLiveUrl] = useState(initialProject?.liveUrl ?? "");

  const [techStack, setTechStack] = useState<string[]>(
    initialProject?.techStack ?? [],
  );
  const [techInput, setTechInput] = useState("");

  const [highlights, setHighlights] = useState<string[]>(
    initialProject?.highlights?.length ? initialProject.highlights : [""],
  );

  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      initialProject?.architectureNodes?.length ||
        initialProject?.telemetryMetrics?.length,
    ),
  );
  const [architectureNodes, setArchitectureNodes] = useState<ArchitectureNode[]>(
    initialProject?.architectureNodes ?? [],
  );
  const [telemetryMetrics, setTelemetryMetrics] = useState<TelemetryMetric[]>(
    initialProject?.telemetryMetrics ?? [],
  );

  const [uploading, setUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [previewBroken, setPreviewBroken] = useState(false);

  const previewUrl = useMemo(
    () => thumbnailUrl.trim() || DEFAULT_PROJECT_THUMBNAIL,
    [thumbnailUrl],
  );

  const addTechChips = (raw: string) => {
    const tokens = raw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0) return;
    setTechStack((prev) => {
      const existing = new Set(prev.map((t) => t.toLowerCase()));
      const next = [...prev];
      for (const token of tokens) {
        if (!existing.has(token.toLowerCase()) && next.length < 20) {
          existing.add(token.toLowerCase());
          next.push(token);
        }
      }
      return next;
    });
    setTechInput("");
  };

  const handleTechKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTechChips(techInput);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorText(null);
    setUploadNotice(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
        note?: string;
      };
      if (!res.ok || !data.url) {
        throw new Error(data.error || "Unable to upload thumbnail image.");
      }
      setThumbnailUrl(data.url);
      setPreviewBroken(false);
      setUploadNotice(data.note ?? "Thumbnail uploaded cleanly.");
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Unable to upload thumbnail image.",
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);

    const pendingTech = techInput.trim()
      ? [
          ...techStack,
          ...techInput
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        ]
      : techStack;

    const dedupedTech = Array.from(new Set(pendingTech)).slice(0, 20);
    const cleanedHighlights = highlights.map((h) => h.trim()).filter(Boolean);
    const cleanedNodes = architectureNodes
      .map((n, idx) => ({
        id: n.id.trim() || `node-${idx + 1}`,
        label: n.label.trim(),
        role: n.role.trim(),
        accent: n.accent,
      }))
      .filter((n) => n.label.length > 0 && n.role.length > 0);
    const cleanedMetrics = telemetryMetrics
      .map((m) => ({
        label: m.label.trim(),
        value: m.value.trim(),
      }))
      .filter((m) => m.label.length > 0 && m.value.length > 0);

    const payload = {
      code: code.trim() || undefined,
      title: title.trim(),
      categoryLabel: categoryLabel.trim(),
      subtitle: subtitle.trim(),
      filterGroup,
      thumbnailUrl: thumbnailUrl.trim(),
      githubUrl: githubUrl.trim(),
      liveUrl: liveUrl.trim(),
      techStack: dedupedTech,
      summary: summary.trim(),
      highlights: cleanedHighlights,
      architectureNodes: cleanedNodes,
      telemetryMetrics: cleanedMetrics,
    };

    setSaving(true);
    try {
      const endpoint =
        mode === "edit" && initialProject
          ? `/api/projects/${initialProject.id}`
          : "/api/projects";
      const res = await fetch(endpoint, {
        method: mode === "edit" ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        project?: ProjectCaseStudy;
        error?: string;
      };
      if (!res.ok || !data.project) {
        throw new Error(
          data.error || "Unable to save project. Please check your inputs.",
        );
      }
      onSaved(data.project);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : "Unable to save project.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={mode === "edit" ? "Edit project" : "Add a new project"}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-lg sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0c0a08] text-[#f5f1e8] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div>
            <p className="font-mono text-[10px] tracking-widest text-[#ede26a] uppercase">
              {mode === "edit" ? `Editing ${initialProject?.code}` : "Neon Postgres · Live CMS"}
            </p>
            <h2 className="font-display text-lg font-bold text-[#f5f1e8] sm:text-xl">
              {mode === "edit" ? "Edit project" : "Add a new project"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project form"
            className="cursor-pointer rounded-lg border border-white/15 p-2 text-[#f5f1e8]/70 transition hover:border-white/40 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 sm:p-6">
          <div className="space-y-5">
            {errorText && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#c83e2b]/50 bg-[#c83e2b]/15 px-3.5 py-2.5 text-xs text-[#f5f1e8]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#f28b7d]" aria-hidden="true" />
                <span>{errorText}</span>
              </div>
            )}

            {/* Thumbnail Upload or URL */}
            <div className="grid gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-white/15 bg-black/60">
                  {previewBroken ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1 px-3 text-center">
                      <ImagePlus className="h-5 w-5 text-[#f5f1e8]/40" aria-hidden="true" />
                      <p className="font-mono text-[10px] text-[#f5f1e8]/55">
                        Preview unavailable
                      </p>
                    </div>
                  ) : (
                    <img
                      src={previewUrl}
                      alt="Project thumbnail preview"
                      onError={() => setPreviewBroken(true)}
                      onLoad={() => setPreviewBroken(false)}
                      className="h-full w-full object-cover"
                    />
                  )}
                  {uploading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/70">
                      <Loader2 className="h-5 w-5 animate-spin text-[#ede26a]" aria-hidden="true" />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col justify-between gap-3 sm:col-span-7">
                <div>
                  <label className="block font-mono text-[11px] font-semibold tracking-wider text-[#f5f1e8]/75 uppercase">
                    Thumbnail Image
                  </label>
                  <p className="mt-0.5 text-xs text-[#f5f1e8]/55">
                    Upload JPG/PNG/WebP/GIF (max 4.5 MB) or paste an image URL.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => handleFileSelected(e.target.files?.[0])}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#ede26a]/40 bg-[#ede26a]/10 px-3 py-1.5 font-mono text-xs font-semibold text-[#ede26a] transition hover:bg-[#ede26a]/20 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploading ? "Uploading..." : "Upload image"}
                  </button>
                  {thumbnailUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setThumbnailUrl("");
                        setPreviewBroken(false);
                        setUploadNotice(null);
                      }}
                      className="cursor-pointer font-mono text-[11px] text-[#f5f1e8]/55 hover:text-[#f5f1e8]"
                    >
                      Use default
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Link2
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#f5f1e8]/40"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={thumbnailUrl}
                    onChange={(e) => {
                      setThumbnailUrl(e.target.value);
                      setPreviewBroken(false);
                      setUploadNotice(null);
                    }}
                    placeholder="https://... or /projects/my-shot.jpg"
                    className="w-full rounded-lg border border-white/15 bg-black/50 py-2 pr-3 pl-9 font-mono text-xs text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#ede26a]/60 focus:outline-none"
                  />
                </div>

                {uploadNotice && (
                  <p className="font-mono text-[10px] text-[#ede26a]/90">{uploadNotice}</p>
                )}
              </div>
            </div>

            {/* Core Identity Row */}
            <div className="grid gap-4 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label
                  htmlFor="proj-title"
                  className="mb-1.5 block font-mono text-[11px] tracking-wider text-[#f5f1e8]/75 uppercase"
                >
                  Title *
                </label>
                <input
                  id="proj-title"
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Voice RAG Copilot"
                  className="w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#ede26a]/60 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="proj-code"
                  className="mb-1.5 block font-mono text-[11px] tracking-wider text-[#f5f1e8]/75 uppercase"
                >
                  Code
                </label>
                <input
                  id="proj-code"
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder={suggestedCode}
                  className="w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2.5 font-mono text-sm text-[#ede26a] placeholder:text-[#f5f1e8]/35 focus:border-[#ede26a]/60 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <span className="mb-1.5 block font-mono text-[11px] tracking-wider text-[#f5f1e8]/75 uppercase">
                  Category *
                </span>
                <div className="grid grid-cols-2 rounded-lg border border-white/15 bg-black/50 p-0.5">
                  {(["Gen AI", "Full-Stack"] as ProjectGroup[]).map((group) => (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setFilterGroup(group)}
                      className={`cursor-pointer rounded-md px-2 py-2 font-mono text-[10px] font-semibold transition ${
                        filterGroup === group
                          ? "bg-[#ede26a] text-[#191715]"
                          : "text-[#f5f1e8]/70 hover:text-white"
                      }`}
                    >
                      {group}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="proj-category-label"
                  className="mb-1.5 block font-mono text-[11px] tracking-wider text-[#f5f1e8]/75 uppercase"
                >
                  Category Label *
                </label>
                <input
                  id="proj-category-label"
                  required
                  type="text"
                  value={categoryLabel}
                  onChange={(e) => setCategoryLabel(e.target.value)}
                  placeholder="e.g. Gen AI · LangGraph & Voice"
                  className="w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#ede26a]/60 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="proj-subtitle"
                  className="mb-1.5 block font-mono text-[11px] tracking-wider text-[#f5f1e8]/75 uppercase"
                >
                  Short Subtitle *
                </label>
                <input
                  id="proj-subtitle"
                  required
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="One-line engineering headline"
                  className="w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#ede26a]/60 focus:outline-none"
                />
              </div>
            </div>

            {/* Summary */}
            <div>
              <label
                htmlFor="proj-summary"
                className="mb-1.5 block font-mono text-[11px] tracking-wider text-[#f5f1e8]/75 uppercase"
              >
                Summary *
              </label>
              <textarea
                id="proj-summary"
                required
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Describe what you built, the architecture, and the real-world outcome..."
                className="w-full resize-y rounded-lg border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm leading-relaxed text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#ede26a]/60 focus:outline-none"
              />
            </div>

            {/* Optional GitHub & Live Demo Links */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="proj-github"
                  className="mb-1.5 block font-mono text-[11px] tracking-wider text-[#f5f1e8]/75 uppercase"
                >
                  GitHub URL <span className="text-[#f5f1e8]/40">(optional)</span>
                </label>
                <input
                  id="proj-github"
                  type="url"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/gokul04112003/..."
                  className="w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2.5 font-mono text-xs text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#ede26a]/60 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="proj-live"
                  className="mb-1.5 block font-mono text-[11px] tracking-wider text-[#f5f1e8]/75 uppercase"
                >
                  Live Demo URL <span className="text-[#f5f1e8]/40">(optional)</span>
                </label>
                <input
                  id="proj-live"
                  type="url"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder="https://your-project.vercel.app"
                  className="w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2.5 font-mono text-xs text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#ede26a]/60 focus:outline-none"
                />
              </div>
            </div>

            {/* Tech Stack Chips */}
            <div>
              <label
                htmlFor="proj-tech"
                className="mb-1.5 block font-mono text-[11px] tracking-wider text-[#f5f1e8]/75 uppercase"
              >
                Tech Stack
              </label>
              <div className="flex flex-wrap gap-1.5">
                {techStack.map((tech) => (
                  <span
                    key={tech}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-1 font-mono text-xs text-[#f5f1e8]"
                  >
                    {tech}
                    <button
                      type="button"
                      onClick={() =>
                        setTechStack((prev) => prev.filter((item) => item !== tech))
                      }
                      aria-label={`Remove ${tech}`}
                      className="cursor-pointer text-[#f5f1e8]/50 hover:text-[#f28b7d]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  id="proj-tech"
                  type="text"
                  value={techInput}
                  onChange={(e) => setTechInput(e.target.value)}
                  onKeyDown={handleTechKeyDown}
                  placeholder="Type a skill and press Enter (e.g. Next.js, Neon, Gemini)"
                  className="flex-1 rounded-lg border border-white/15 bg-black/50 px-3.5 py-2 font-mono text-xs text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#ede26a]/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => addTechChips(techInput)}
                  className="cursor-pointer rounded-lg border border-white/15 bg-white/[0.05] px-3 py-2 font-mono text-xs text-[#f5f1e8]/85 transition hover:border-[#ede26a]/50 hover:text-[#ede26a]"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Engineering Highlights */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="font-mono text-[11px] tracking-wider text-[#f5f1e8]/75 uppercase">
                  Key Highlights
                </span>
                <button
                  type="button"
                  onClick={() => setHighlights((prev) => [...prev, ""])}
                  className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[#ede26a] hover:underline"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  Add bullet
                </button>
              </div>
              <div className="space-y-2">
                {highlights.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => {
                        const value = e.target.value;
                        setHighlights((prev) =>
                          prev.map((h, i) => (i === idx ? value : h)),
                        );
                      }}
                      placeholder={`Highlight #${idx + 1}`}
                      className="flex-1 rounded-lg border border-white/15 bg-black/50 px-3 py-2 text-xs text-[#f5f1e8] placeholder:text-[#f5f1e8]/35 focus:border-[#ede26a]/60 focus:outline-none"
                    />
                    {highlights.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setHighlights((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove highlight ${idx + 1}`}
                        className="cursor-pointer rounded-lg border border-white/10 p-2 text-[#f5f1e8]/50 hover:border-[#c83e2b]/50 hover:text-[#f28b7d]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Collapsible Advanced Architecture & Metrics */}
            <div className="rounded-xl border border-white/10 bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left"
              >
                <span className="font-mono text-xs font-semibold text-[#f5f1e8]/85">
                  Advanced details (Architecture topology &amp; metrics)
                </span>
                {showAdvanced ? (
                  <ChevronUp className="h-4 w-4 text-[#f5f1e8]/60" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#f5f1e8]/60" aria-hidden="true" />
                )}
              </button>

              {showAdvanced && (
                <div className="space-y-5 border-t border-white/10 p-4">
                  {/* Architecture Nodes */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-[11px] text-[#f5f1e8]/70 uppercase">
                        Execution Topology Nodes
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setArchitectureNodes((prev) => [
                            ...prev,
                            {
                              id: `node-${prev.length + 1}`,
                              label: "",
                              role: "",
                              accent: ACCENT_OPTIONS[prev.length % ACCENT_OPTIONS.length],
                            },
                          ])
                        }
                        className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[#ede26a] hover:underline"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        Add node
                      </button>
                    </div>
                    <div className="space-y-2">
                      {architectureNodes.map((node, idx) => (
                        <div key={idx} className="grid gap-2 sm:grid-cols-12">
                          <input
                            type="text"
                            value={node.label}
                            onChange={(e) => {
                              const label = e.target.value;
                              setArchitectureNodes((prev) =>
                                prev.map((n, i) => (i === idx ? { ...n, label } : n)),
                              );
                            }}
                            placeholder="Label (e.g. FastAPI)"
                            className="rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 font-mono text-xs text-[#f5f1e8] sm:col-span-4"
                          />
                          <input
                            type="text"
                            value={node.role}
                            onChange={(e) => {
                              const role = e.target.value;
                              setArchitectureNodes((prev) =>
                                prev.map((n, i) => (i === idx ? { ...n, role } : n)),
                              );
                            }}
                            placeholder="Role description"
                            className="rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 text-xs text-[#f5f1e8] sm:col-span-5"
                          />
                          <div className="flex items-center gap-1.5 sm:col-span-3">
                            <select
                              value={node.accent}
                              onChange={(e) => {
                                const accent = e.target.value as ArchitectureAccent;
                                setArchitectureNodes((prev) =>
                                  prev.map((n, i) => (i === idx ? { ...n, accent } : n)),
                                );
                              }}
                              aria-label={`Accent color for node ${idx + 1}`}
                              className="flex-1 rounded-lg border border-white/15 bg-black/70 px-2 py-1.5 font-mono text-xs text-[#f5f1e8]"
                            >
                              {ACCENT_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() =>
                                setArchitectureNodes((prev) =>
                                  prev.filter((_, i) => i !== idx),
                                )
                              }
                              aria-label={`Remove node ${idx + 1}`}
                              className="cursor-pointer rounded-lg border border-white/10 p-1.5 text-[#f5f1e8]/50 hover:text-[#f28b7d]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Telemetry Metrics */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="font-mono text-[11px] text-[#f5f1e8]/70 uppercase">
                        Telemetry Metrics
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setTelemetryMetrics((prev) => [
                            ...prev,
                            { label: "", value: "" },
                          ])
                        }
                        className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] text-[#ede26a] hover:underline"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        Add metric
                      </button>
                    </div>
                    <div className="space-y-2">
                      {telemetryMetrics.map((metric, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={metric.label}
                            onChange={(e) => {
                              const label = e.target.value;
                              setTelemetryMetrics((prev) =>
                                prev.map((m, i) => (i === idx ? { ...m, label } : m)),
                              );
                            }}
                            placeholder="Label (e.g. Latency)"
                            className="flex-1 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 font-mono text-xs text-[#f5f1e8]"
                          />
                          <input
                            type="text"
                            value={metric.value}
                            onChange={(e) => {
                              const value = e.target.value;
                              setTelemetryMetrics((prev) =>
                                prev.map((m, i) => (i === idx ? { ...m, value } : m)),
                              );
                            }}
                            placeholder="Value (e.g. 120ms)"
                            className="flex-1 rounded-lg border border-white/15 bg-black/50 px-2.5 py-1.5 font-mono text-xs text-[#ede26a]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setTelemetryMetrics((prev) =>
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            aria-label={`Remove metric ${idx + 1}`}
                            className="cursor-pointer rounded-lg border border-white/10 p-1.5 text-[#f5f1e8]/50 hover:text-[#f28b7d]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Footer Actions */}
          <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-white/15 px-4 py-2 font-display text-sm text-[#f5f1e8]/75 transition hover:border-white/40 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#ede26a] px-5 py-2 font-display text-sm font-semibold text-[#191715] transition hover:bg-[#f4ea7f] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {mode === "edit" ? "Save changes" : "Publish project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
