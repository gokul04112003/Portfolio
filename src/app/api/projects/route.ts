import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { requireProjectWriteAccess } from "@/lib/admin-guard";
import { isDatabaseConfigured } from "@/lib/db";
import { createProject, listProjectsWithMeta } from "@/lib/projects-store";
import { projectInputSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = performance.now();
  try {
    const result = await listProjectsWithMeta();
    metric("portfolio.projects.listed", 1, {
      outcome: "success",
      storage: result.storageMode,
    });
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    metric("portfolio.projects.listed", 1, { outcome: "error" });
    console.error("[GET /api/projects]", err);
    return NextResponse.json(
      { error: "Unable to load portfolio projects." },
      { status: 500 },
    );
  } finally {
    metric("portfolio.projects.list_duration_ms", performance.now() - startedAt);
  }
}

export async function POST(req: NextRequest) {
  const denied = await requireProjectWriteAccess(req);
  if (denied) return denied;

  const startedAt = performance.now();
  try {
    if (!isDatabaseConfigured()) {
      metric("portfolio.projects.created", 1, { outcome: "unconfigured" });
      return NextResponse.json(
        {
          error:
            "DATABASE_URL is not configured yet. Connect Neon Postgres in .env.local or Vercel to save new projects.",
        },
        { status: 503 },
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      metric("portfolio.projects.created", 1, { outcome: "invalid" });
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const parsed = projectInputSchema.safeParse(body);
    if (!parsed.success) {
      metric("portfolio.projects.created", 1, { outcome: "invalid" });
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Please check all required project fields.",
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const project = await createProject(parsed.data);
    metric("portfolio.projects.created", 1, {
      outcome: "success",
      group: project.filterGroup === "Gen AI" ? "gen_ai" : "full_stack",
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    metric("portfolio.projects.created", 1, { outcome: "error" });
    console.error("[POST /api/projects]", err);
    return NextResponse.json(
      { error: "Failed to save the new project to Neon Postgres." },
      { status: 500 },
    );
  } finally {
    metric("portfolio.projects.create_duration_ms", performance.now() - startedAt);
  }
}
