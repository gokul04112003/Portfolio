"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import type { ProjectCaseStudy } from "@/data/portfolio";
import type { StorageMode } from "@/lib/projects-store";
import { EditorialNav, type PortfolioView } from "@/components/EditorialNav";
import { HeroStippleStage } from "@/components/HeroStippleStage";
import { PortfolioShowcase } from "@/components/PortfolioShowcase";
import { AboutSplitView } from "@/components/AboutSplitView";
import { ContactsView } from "@/components/ContactsView";
import { ProjectDetailModal } from "@/components/ProjectDetailModal";
import { ProjectFormModal } from "@/components/ProjectFormModal";
import { VoiceAssistantWidget } from "@/components/VoiceAssistantWidget";

const VALID_VIEWS: PortfolioView[] = ["hero", "portfolio", "about", "contacts"];

function computeNextCode(projects: Pick<ProjectCaseStudy, "code">[]): string {
  let maxNum = 0;
  for (const project of projects) {
    const match = project.code.match(/(\d+)/);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `SYS-${String(maxNum + 1).padStart(2, "0")}`;
}

interface PortfolioAppProps {
  initialProjects: ProjectCaseStudy[];
  initialStorageMode: StorageMode;
}

export function PortfolioApp({
  initialProjects,
  initialStorageMode,
}: PortfolioAppProps) {
  const [activeView, setActiveView] = useState<PortfolioView>("hero");
  const [hasVisitedHero, setHasVisitedHero] = useState<boolean>(false);
  const [projects, setProjects] = useState<ProjectCaseStudy[]>(initialProjects);
  const [storageMode, setStorageMode] = useState<StorageMode>(initialStorageMode);
  const [activeProject, setActiveProject] = useState<ProjectCaseStudy | null>(null);
  const [formState, setFormState] = useState<
    | { mode: "create"; project?: null }
    | { mode: "edit"; project: ProjectCaseStudy }
    | null
  >(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  // Sync view with URL hash for deep-linking & browser back/forward
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace("#", "") as PortfolioView;
      if (VALID_VIEWS.includes(hash)) {
        setActiveView(hash);
        if (hash !== "hero") setHasVisitedHero(true);
      }
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (formState) {
          setFormState(null);
        } else {
          setActiveProject(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [formState]);

  const refreshProjects = useCallback(async () => {
    try {
      const res = await fetch("/api/projects", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        projects?: ProjectCaseStudy[];
        storageMode?: StorageMode;
      };
      if (Array.isArray(data.projects)) {
        setProjects(data.projects);
      }
      if (data.storageMode) {
        setStorageMode(data.storageMode);
      }
    } catch {
      // Keep current list on transient network error
    }
  }, []);

  const navigate = useCallback((view: PortfolioView) => {
    setActiveProject(null);
    setFormState(null);
    setHasVisitedHero(true);
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    if (typeof window !== "undefined") {
      const targetHash = view === "hero" ? "" : `#${view}`;
      if (window.location.hash !== targetHash) {
        window.history.pushState(null, "", targetHash || window.location.pathname);
      }
    }
  }, []);

  const handleProjectSaved = useCallback(
    async (saved: ProjectCaseStudy) => {
      const wasEdit = formState?.mode === "edit";
      setFormState(null);
      setProjects((prev) => {
        if (wasEdit) {
          return prev.map((item) => (item.id === saved.id ? saved : item));
        }
        return [...prev, saved];
      });
      setStorageMode("neon");
      setActiveProject(saved);
      showToast(
        wasEdit
          ? `Updated "${saved.title}" in Neon Postgres.`
          : `Published "${saved.title}" to Neon Postgres.`,
      );
      await refreshProjects();
    },
    [formState?.mode, refreshProjects, showToast],
  );

  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Unable to delete project.");
      }
      setProjects((prev) => prev.filter((item) => item.id !== projectId));
      setActiveProject(null);
      showToast("Project deleted from Neon Postgres.");
      await refreshProjects();
    },
    [refreshProjects, showToast],
  );

  const suggestedCode = useMemo(() => computeNextCode(projects), [projects]);
  const navTheme =
    activeView === "about" || activeView === "contacts" ? "cream" : "dark";

  return (
    <div className="min-h-dvh w-full">
      <EditorialNav activeView={activeView} onNavigate={navigate} theme={navTheme} />

      <main className="min-h-dvh w-full">
        {activeView === "hero" && (
          <HeroStippleStage
            skipIntro={hasVisitedHero}
            onEnterPortfolio={() => navigate("portfolio")}
          />
        )}

        {activeView === "portfolio" && (
          <PortfolioShowcase
            projects={projects}
            storageMode={storageMode}
            onOpenProject={(project) => setActiveProject(project)}
            onAddProject={() => setFormState({ mode: "create" })}
            onEditProject={(project) => setFormState({ mode: "edit", project })}
          />
        )}

        {activeView === "about" && (
          <AboutSplitView
            projects={projects}
            onLeaveRequest={() => navigate("contacts")}
          />
        )}

        {activeView === "contacts" && <ContactsView />}
      </main>

      <ProjectDetailModal
        key={activeProject?.id ?? "closed"}
        project={activeProject}
        onClose={() => setActiveProject(null)}
        onEdit={(project) => {
          setActiveProject(null);
          setFormState({ mode: "edit", project });
        }}
        onDelete={handleDeleteProject}
      />

      {formState && (
        <ProjectFormModal
          key={
            formState.mode === "edit"
              ? `edit-${formState.project.id}`
              : "create-new"
          }
          mode={formState.mode}
          initialProject={formState.mode === "edit" ? formState.project : null}
          suggestedCode={suggestedCode}
          onClose={() => setFormState(null)}
          onSaved={handleProjectSaved}
        />
      )}

      <VoiceAssistantWidget
        projects={projects}
        theme={navTheme}
        onOpenProject={(project) => setActiveProject(project)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 z-50 inline-flex items-center gap-2 rounded-full border border-[#ede26a]/40 bg-[#120e0a]/95 px-4 py-2 font-mono text-xs text-[#f5f1e8] shadow-2xl backdrop-blur-md"
        >
          <CheckCircle2 className="h-4 w-4 text-[#ede26a]" aria-hidden="true" />
          {toast}
        </div>
      )}
    </div>
  );
}
