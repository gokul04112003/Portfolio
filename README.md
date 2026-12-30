<<<<<<< HEAD
# Gokulraj G — Python, Full-Stack & Gen AI Portfolio

An interactive editorial portfolio built with **Next.js 15**, **React 19**, **Three.js (WebGL)**, **Canvas 2D**, **Tailwind CSS v4**, **Neon Postgres**, **Vercel Blob**, and **Gemini AI (`gemini-helium` + `gemini-3.8-flash-lite-tts`)**.

## Highlights

- **Hero Stipple & Cursor Brush Stage (`src/components/HeroStippleStage.tsx`)** — Particle stipple intro resolving into an editorial studio portrait with interactive pointer stipple-reveal brushing.
- **Live Cloud Project CMS (`src/components/ProjectFormModal.tsx`, `src/app/api/projects/**`)** — Add, edit, and delete projects persisted in **Neon Postgres**, with image uploads via **Vercel Blob** (or external image URLs), optional GitHub & Live Demo links, and automatic live project count updates on the About page.
- **Curved 3D Cylindrical Carousel & 2-Column Grid (`src/components/CurvedCarousel3D.tsx`, `src/components/PortfolioShowcase.tsx`)** — WebGL cylindrical curved cards with chromatic edge aberration, `+` crosshair reticles, `All / Gen AI / Full-Stack` filters, and scroll-curved 2-column grid mode.
- **AI Voice Guide (`src/components/VoiceAssistantWidget.tsx`, `src/app/api/assistant/route.ts`)** — Ask questions by microphone or text about any live project. Powered by `gemini-helium` for grounded answers and `gemini-3.8-flash-lite-tts` (`v1beta`) for spoken replies (automatically falling back to browser speech synthesis when `GEMINI_API_KEY` is not yet configured).
- **Split-Dither Editorial About & Contacts (`src/components/AboutSplitView.tsx`, `src/components/ContactsView.tsx`)** — 50/50 split portrait with procedural stipple dither continuation, burnt-terracotta editorial typography, verified education/certifications, and live clock contact form.

## Environment Variables

Copy `.env.example` to `.env.local` (already configured locally for Neon Postgres) and set these variables in Vercel Project Settings when deploying:

- `DATABASE_URL` — Neon Postgres connection string (required for adding/editing/deleting projects).
- `BLOB_READ_WRITE_TOKEN` — Vercel Blob token for cloud image uploads (optional locally, where uploads save to `public/projects/uploads/`; required on Vercel).
- `GEMINI_API_KEY` — Google Gemini API key for `gemini-helium` + `gemini-3.8-flash-lite-tts` voice answers.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Security Note (Auth Deferred)

Owner authentication for project write/upload routes (`POST /api/projects`, `PATCH/DELETE /api/projects/[id]`, `POST /api/upload`) is intentionally deferred for now. Before deploying publicly to Vercel, add owner session verification inside `src/lib/admin-guard.ts` (`requireProjectWriteAccess`).
=======
# Portfolio
>>>>>>> 740975c2589495d076cd80935038c4959fe51ba9
