import {
  PROJECTS as STATIC_PROJECTS,
  type ArchitectureNode,
  type ProjectCaseStudy,
  type TelemetryMetric,
} from "@/data/portfolio";
import { getSql, isDatabaseConfigured } from "@/lib/db";
import {
  DEFAULT_PROJECT_THUMBNAIL,
  normalizeOptionalUrl,
  slugifyProjectTitle,
  type ProjectInput,
  type ProjectPatchInput,
} from "@/lib/validation";

interface ProjectRow {
  id: string;
  code: string;
  title: string;
  category_label: string;
  subtitle: string;
  filter_group: "Gen AI" | "Full-Stack";
  thumbnail_url: string;
  github_url: string | null;
  live_url: string | null;
  tech_stack: unknown;
  summary: string;
  highlights: unknown;
  architecture_nodes: unknown;
  telemetry_metrics: unknown;
  sort_order: number;
  created_at: string | Date;
  updated_at: string | Date;
}

export type StorageMode = "neon" | "static-fallback";

let schemaEnsured = false;
const PROJECTS_CACHE_TTL_MS = 60_000;
let projectsCache: {
  projects: ProjectCaseStudy[];
  storageMode: StorageMode;
  expiresAt: number;
} | null = null;

export function invalidateProjectsCache(): void {
  projectsCache = null;
}

function parseStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
}

function parseArchitectureNodes(val: unknown): ArchitectureNode[] {
  if (!Array.isArray(val)) return [];
  const validAccents = new Set(["cyan", "emerald", "amber", "violet"]);
  return val
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      id: typeof item.id === "string" && item.id.trim() ? item.id : `node-${idx + 1}`,
      label: typeof item.label === "string" ? item.label : "",
      role: typeof item.role === "string" ? item.role : "",
      accent: (validAccents.has(String(item.accent))
        ? String(item.accent)
        : "cyan") as ArchitectureNode["accent"],
    }))
    .filter((node) => node.label.length > 0);
}

function parseTelemetryMetrics(val: unknown): TelemetryMetric[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      label: typeof item.label === "string" ? item.label : "",
      value: typeof item.value === "string" ? item.value : "",
    }))
    .filter((m) => m.label.length > 0 && m.value.length > 0);
}

function rowToProject(row: ProjectRow): ProjectCaseStudy {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    categoryLabel: row.category_label,
    subtitle: row.subtitle,
    filterGroup: row.filter_group,
    thumbnailUrl: row.thumbnail_url || DEFAULT_PROJECT_THUMBNAIL,
    ...(row.github_url ? { githubUrl: row.github_url } : {}),
    ...(row.live_url ? { liveUrl: row.live_url } : {}),
    techStack: parseStringArray(row.tech_stack),
    summary: row.summary,
    highlights: parseStringArray(row.highlights),
    architectureNodes: parseArchitectureNodes(row.architecture_nodes),
    telemetryMetrics: parseTelemetryMetrics(row.telemetry_metrics),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at),
  };
}

export async function ensureProjectsSchema(): Promise<void> {
  if (schemaEnsured) return;
  const sql = getSql();
  await sql`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      category_label TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      filter_group TEXT NOT NULL CHECK (filter_group IN ('Gen AI', 'Full-Stack')),
      thumbnail_url TEXT NOT NULL,
      github_url TEXT,
      live_url TEXT,
      tech_stack JSONB NOT NULL DEFAULT '[]'::jsonb,
      summary TEXT NOT NULL,
      highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
      architecture_nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
      telemetry_metrics JSONB NOT NULL DEFAULT '[]'::jsonb,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  schemaEnsured = true;
}

export function generateNextCode(projects: Pick<ProjectCaseStudy, "code">[]): string {
  let maxNum = 0;
  for (const project of projects) {
    const match = project.code.match(/(\d+)/);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  const next = maxNum + 1;
  return `SYS-${String(next).padStart(2, "0")}`;
}

export async function listProjectsWithMeta(options?: {
  forceFresh?: boolean;
}): Promise<{
  projects: ProjectCaseStudy[];
  storageMode: StorageMode;
}> {
  if (!isDatabaseConfigured()) {
    return { projects: STATIC_PROJECTS, storageMode: "static-fallback" };
  }
  if (
    !options?.forceFresh &&
    projectsCache &&
    projectsCache.storageMode === "neon" &&
    Date.now() < projectsCache.expiresAt
  ) {
    return {
      projects: projectsCache.projects,
      storageMode: projectsCache.storageMode,
    };
  }
  try {
    await ensureProjectsSchema();
    const sql = getSql();
    const rows = (await sql`
      SELECT
        id, code, title, category_label, subtitle, filter_group,
        thumbnail_url, github_url, live_url, tech_stack, summary,
        highlights, architecture_nodes, telemetry_metrics, sort_order,
        created_at, updated_at
      FROM projects
      ORDER BY sort_order ASC, created_at ASC
    `) as ProjectRow[];
    const mapped = rows.map(rowToProject);
    projectsCache = {
      projects: mapped,
      storageMode: "neon",
      expiresAt: Date.now() + PROJECTS_CACHE_TTL_MS,
    };
    return {
      projects: mapped,
      storageMode: "neon",
    };
  } catch (err) {
    console.error("[projects-store] Failed reading from Neon Postgres, falling back:", err);
    return { projects: STATIC_PROJECTS, storageMode: "static-fallback" };
  }
}

export async function listProjects(): Promise<ProjectCaseStudy[]> {
  const { projects } = await listProjectsWithMeta();
  return projects;
}

export async function getProjectById(id: string): Promise<ProjectCaseStudy | null> {
  if (!isDatabaseConfigured()) {
    return STATIC_PROJECTS.find((p) => p.id === id) ?? null;
  }
  await ensureProjectsSchema();
  const sql = getSql();
  const rows = (await sql`
    SELECT
      id, code, title, category_label, subtitle, filter_group,
      thumbnail_url, github_url, live_url, tech_stack, summary,
      highlights, architecture_nodes, telemetry_metrics, sort_order,
      created_at, updated_at
    FROM projects
    WHERE id = ${id}
    LIMIT 1
  `) as ProjectRow[];
  return rows[0] ? rowToProject(rows[0]) : null;
}

export async function createProject(input: ProjectInput): Promise<ProjectCaseStudy> {
  await ensureProjectsSchema();
  const sql = getSql();

  const existing = (await sql`SELECT id, code, sort_order FROM projects`) as {
    id: string;
    code: string;
    sort_order: number;
  }[];
  const existingIds = new Set(existing.map((r) => r.id));

  const baseSlug = input.id?.trim() ? input.id.trim() : slugifyProjectTitle(input.title);
  let id = baseSlug;
  let suffix = 2;
  while (existingIds.has(id)) {
    id = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const code = input.code?.trim() ? input.code.trim().toUpperCase() : generateNextCode(existing);
  const maxOrder = existing.reduce((max, r) => Math.max(max, r.sort_order ?? 0), 0);
  const thumbnailUrl = input.thumbnailUrl?.trim() || DEFAULT_PROJECT_THUMBNAIL;

  const techStack = input.techStack.filter(Boolean);
  const highlights = input.highlights.filter(Boolean);
  const architectureNodes = input.architectureNodes.map((n, idx) => ({
    ...n,
    id: n.id || `node-${idx + 1}`,
  }));
  const telemetryMetrics = input.telemetryMetrics.filter((m) => m.label && m.value);

  const rows = (await sql`
    INSERT INTO projects (
      id, code, title, category_label, subtitle, filter_group,
      thumbnail_url, github_url, live_url, tech_stack, summary,
      highlights, architecture_nodes, telemetry_metrics, sort_order
    ) VALUES (
      ${id},
      ${code},
      ${input.title},
      ${input.categoryLabel},
      ${input.subtitle},
      ${input.filterGroup},
      ${thumbnailUrl},
      ${normalizeOptionalUrl(input.githubUrl)},
      ${normalizeOptionalUrl(input.liveUrl)},
      ${JSON.stringify(techStack)}::jsonb,
      ${input.summary},
      ${JSON.stringify(highlights)}::jsonb,
      ${JSON.stringify(architectureNodes)}::jsonb,
      ${JSON.stringify(telemetryMetrics)}::jsonb,
      ${maxOrder + 1}
    )
    RETURNING
      id, code, title, category_label, subtitle, filter_group,
      thumbnail_url, github_url, live_url, tech_stack, summary,
      highlights, architecture_nodes, telemetry_metrics, sort_order,
      created_at, updated_at
  `) as ProjectRow[];

  invalidateProjectsCache();
  return rowToProject(rows[0]);
}

export async function updateProject(
  id: string,
  patch: ProjectPatchInput,
): Promise<ProjectCaseStudy | null> {
  await ensureProjectsSchema();
  const sql = getSql();

  const currentRows = (await sql`
    SELECT
      id, code, title, category_label, subtitle, filter_group,
      thumbnail_url, github_url, live_url, tech_stack, summary,
      highlights, architecture_nodes, telemetry_metrics, sort_order,
      created_at, updated_at
    FROM projects
    WHERE id = ${id}
    LIMIT 1
  `) as ProjectRow[];

  const current = currentRows[0];
  if (!current) return null;

  const next = {
    code: patch.code !== undefined && patch.code.trim() ? patch.code.trim().toUpperCase() : current.code,
    title: patch.title ?? current.title,
    categoryLabel: patch.categoryLabel ?? current.category_label,
    subtitle: patch.subtitle ?? current.subtitle,
    filterGroup: patch.filterGroup ?? current.filter_group,
    thumbnailUrl:
      patch.thumbnailUrl !== undefined
        ? patch.thumbnailUrl.trim() || DEFAULT_PROJECT_THUMBNAIL
        : current.thumbnail_url,
    githubUrl:
      patch.githubUrl !== undefined ? normalizeOptionalUrl(patch.githubUrl) : current.github_url,
    liveUrl: patch.liveUrl !== undefined ? normalizeOptionalUrl(patch.liveUrl) : current.live_url,
    techStack:
      patch.techStack !== undefined
        ? patch.techStack.filter(Boolean)
        : parseStringArray(current.tech_stack),
    summary: patch.summary ?? current.summary,
    highlights:
      patch.highlights !== undefined
        ? patch.highlights.filter(Boolean)
        : parseStringArray(current.highlights),
    architectureNodes:
      patch.architectureNodes !== undefined
        ? patch.architectureNodes.map((n, idx) => ({ ...n, id: n.id || `node-${idx + 1}` }))
        : parseArchitectureNodes(current.architecture_nodes),
    telemetryMetrics:
      patch.telemetryMetrics !== undefined
        ? patch.telemetryMetrics.filter((m) => m.label && m.value)
        : parseTelemetryMetrics(current.telemetry_metrics),
  };

  const rows = (await sql`
    UPDATE projects
    SET
      code = ${next.code},
      title = ${next.title},
      category_label = ${next.categoryLabel},
      subtitle = ${next.subtitle},
      filter_group = ${next.filterGroup},
      thumbnail_url = ${next.thumbnailUrl},
      github_url = ${next.githubUrl},
      live_url = ${next.liveUrl},
      tech_stack = ${JSON.stringify(next.techStack)}::jsonb,
      summary = ${next.summary},
      highlights = ${JSON.stringify(next.highlights)}::jsonb,
      architecture_nodes = ${JSON.stringify(next.architectureNodes)}::jsonb,
      telemetry_metrics = ${JSON.stringify(next.telemetryMetrics)}::jsonb,
      updated_at = NOW()
    WHERE id = ${id}
    RETURNING
      id, code, title, category_label, subtitle, filter_group,
      thumbnail_url, github_url, live_url, tech_stack, summary,
      highlights, architecture_nodes, telemetry_metrics, sort_order,
      created_at, updated_at
  `) as ProjectRow[];

  invalidateProjectsCache();
  return rows[0] ? rowToProject(rows[0]) : null;
}

export async function deleteProject(id: string): Promise<boolean> {
  await ensureProjectsSchema();
  const sql = getSql();
  const rows = (await sql`
    DELETE FROM projects
    WHERE id = ${id}
    RETURNING id
  `) as { id: string }[];
  invalidateProjectsCache();
  return rows.length > 0;
}
