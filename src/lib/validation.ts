import { z } from "zod";

export const DEFAULT_PROJECT_THUMBNAIL = "/projects/hospital-agent.jpg";

export function isSafeAssetOrWebUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafeWebUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const optionalWebUrlSchema = z
  .string()
  .trim()
  .max(500, "URL must be 500 characters or fewer")
  .refine(isSafeWebUrl, "URL must start with https:// or http://")
  .optional()
  .or(z.literal(""));

export const architectureNodeSchema = z.object({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1, "Node label is required").max(80),
  role: z.string().trim().min(1, "Node role is required").max(160),
  accent: z.enum(["cyan", "emerald", "amber", "violet"]).default("cyan"),
});

export const telemetryMetricSchema = z.object({
  label: z.string().trim().min(1, "Metric label is required").max(60),
  value: z.string().trim().min(1, "Metric value is required").max(60),
});

export const projectInputSchema = z.object({
  id: z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-z0-9-]*$/, "Slug may only contain lowercase letters, numbers, and hyphens")
    .optional(),
  code: z.string().trim().max(24).optional(),
  title: z.string().trim().min(2, "Project title is required").max(100),
  categoryLabel: z.string().trim().min(2, "Category label is required").max(120),
  subtitle: z.string().trim().min(4, "Short subtitle is required").max(220),
  filterGroup: z.enum(["Gen AI", "Full-Stack"]),
  thumbnailUrl: z
    .string()
    .trim()
    .max(600, "Thumbnail URL must be 600 characters or fewer")
    .refine(
      (val) => val === "" || isSafeAssetOrWebUrl(val),
      "Thumbnail URL must be an https:// link or a relative path starting with /",
    )
    .optional()
    .default(""),
  githubUrl: optionalWebUrlSchema,
  liveUrl: optionalWebUrlSchema,
  techStack: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  summary: z.string().trim().min(10, "Summary should be at least 10 characters").max(1500),
  highlights: z.array(z.string().trim().min(1).max(320)).max(12).default([]),
  architectureNodes: z.array(architectureNodeSchema).max(8).default([]),
  telemetryMetrics: z.array(telemetryMetricSchema).max(6).default([]),
});

export const projectPatchSchema = projectInputSchema.partial().omit({ id: true });

export type ProjectInput = z.infer<typeof projectInputSchema>;
export type ProjectPatchInput = z.infer<typeof projectPatchSchema>;

export function slugifyProjectTitle(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || `project-${Date.now()}`;
}

export function normalizeOptionalUrl(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
