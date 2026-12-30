import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { metric } from "@vercel/functions";
import { NextRequest, NextResponse } from "next/server";
import { requireProjectWriteAccess } from "@/lib/admin-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 4.5 * 1024 * 1024;
const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export async function POST(req: NextRequest) {
  const denied = await requireProjectWriteAccess(req);
  if (denied) return denied;

  const startedAt = performance.now();
  try {
    const formData = await req.formData().catch(() => null);
    const file = formData?.get("file");

    if (!(file instanceof File)) {
      metric("portfolio.upload.completed", 1, { outcome: "invalid" });
      return NextResponse.json({ error: "Please select an image file to upload." }, { status: 400 });
    }

    const ext = MIME_TO_EXT[file.type];
    if (!ext) {
      metric("portfolio.upload.completed", 1, { outcome: "invalid" });
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, and GIF images are supported." },
        { status: 400 },
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      metric("portfolio.upload.completed", 1, { outcome: "invalid" });
      return NextResponse.json(
        { error: "Image must be smaller than 4.5 MB." },
        { status: 400 },
      );
    }

    const filename = `projects/${randomUUID()}.${ext}`;

    // Primary cloud storage: Vercel Blob (required on Vercel serverless deployments)
    if (process.env.BLOB_READ_WRITE_TOKEN?.trim()) {
      const blob = await put(filename, file, {
        access: "public",
        contentType: file.type,
        addRandomSuffix: true,
      });
      metric("portfolio.upload.completed", 1, {
        outcome: "success",
        provider: "vercel_blob",
      });
      return NextResponse.json({ url: blob.url, provider: "vercel-blob" }, { status: 201 });
    }

    // On Vercel without Blob configured, filesystem is ephemeral — guide the user clearly.
    if (process.env.VERCEL === "1") {
      metric("portfolio.upload.completed", 1, { outcome: "unconfigured" });
      return NextResponse.json(
        {
          error:
            "Vercel Blob is not connected yet. Connect a Blob store (BLOB_READ_WRITE_TOKEN) on Vercel, or paste an image URL instead.",
        },
        { status: 503 },
      );
    }

    // Local development fallback so uploads work immediately before connecting Vercel Blob
    const uploadDir = path.join(process.cwd(), "public", "projects", "uploads");
    await mkdir(uploadDir, { recursive: true });
    const safeName = `${randomUUID()}.${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadDir, safeName), bytes);

    metric("portfolio.upload.completed", 1, {
      outcome: "success",
      provider: "local_dev",
    });

    return NextResponse.json(
      {
        url: `/projects/uploads/${safeName}`,
        provider: "local-dev",
        note: "Saved locally for development. Connect Vercel Blob (BLOB_READ_WRITE_TOKEN) before deploying to Vercel.",
      },
      { status: 201 },
    );
  } catch (err) {
    metric("portfolio.upload.completed", 1, { outcome: "error" });
    console.error("[POST /api/upload]", err);
    return NextResponse.json(
      { error: "Image upload failed. Please try another file or paste an image URL." },
      { status: 500 },
    );
  } finally {
    metric("portfolio.upload.duration_ms", performance.now() - startedAt);
  }
}
