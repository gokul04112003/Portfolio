import { NextRequest, NextResponse } from "next/server";
import { metric } from "@vercel/functions";
import { requireProjectWriteAccess } from "@/lib/admin-guard";
import { isDatabaseConfigured } from "@/lib/db";
import { deleteProject, getProjectById, updateProject } from "@/lib/projects-store";
import { projectPatchSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const VALID_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

export async function GET(_req: NextRequest, context: RouteContext) {
  const { id } = await context.params;
  if (!VALID_ID.test(id)) {
    return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
  }

  try {
    const project = await getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }
    return NextResponse.json({ project }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[GET /api/projects/:id]", err);
    return NextResponse.json({ error: "Unable to load project." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const denied = await requireProjectWriteAccess(req);
  if (denied) return denied;

  const { id } = await context.params;
  if (!VALID_ID.test(id)) {
    return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
  }

  const startedAt = performance.now();
  try {
    if (!isDatabaseConfigured()) {
      metric("portfolio.projects.updated", 1, { outcome: "unconfigured" });
      return NextResponse.json(
        { error: "DATABASE_URL is not configured yet. Connect Neon Postgres to update projects." },
        { status: 503 },
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      metric("portfolio.projects.updated", 1, { outcome: "invalid" });
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }

    const parsed = projectPatchSchema.safeParse(body);
    if (!parsed.success) {
      metric("portfolio.projects.updated", 1, { outcome: "invalid" });
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Please check the updated project fields.",
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const project = await updateProject(id, parsed.data);
    if (!project) {
      metric("portfolio.projects.updated", 1, { outcome: "not_found" });
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    metric("portfolio.projects.updated", 1, { outcome: "success" });
    return NextResponse.json({ project });
  } catch (err) {
    metric("portfolio.projects.updated", 1, { outcome: "error" });
    console.error("[PATCH /api/projects/:id]", err);
    return NextResponse.json(
      { error: "Failed to update project in Neon Postgres." },
      { status: 500 },
    );
  } finally {
    metric("portfolio.projects.update_duration_ms", performance.now() - startedAt);
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const denied = await requireProjectWriteAccess(req);
  if (denied) return denied;

  const { id } = await context.params;
  if (!VALID_ID.test(id)) {
    return NextResponse.json({ error: "Invalid project id." }, { status: 400 });
  }

  const startedAt = performance.now();
  try {
    if (!isDatabaseConfigured()) {
      metric("portfolio.projects.deleted", 1, { outcome: "unconfigured" });
      return NextResponse.json(
        { error: "DATABASE_URL is not configured yet. Connect Neon Postgres to delete projects." },
        { status: 503 },
      );
    }

    const deleted = await deleteProject(id);
    if (!deleted) {
      metric("portfolio.projects.deleted", 1, { outcome: "not_found" });
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    metric("portfolio.projects.deleted", 1, { outcome: "success" });
    return NextResponse.json({ deleted: true, id });
  } catch (err) {
    metric("portfolio.projects.deleted", 1, { outcome: "error" });
    console.error("[DELETE /api/projects/:id]", err);
    return NextResponse.json(
      { error: "Failed to delete project from Neon Postgres." },
      { status: 500 },
    );
  } finally {
    metric("portfolio.projects.delete_duration_ms", performance.now() - startedAt);
  }
}
