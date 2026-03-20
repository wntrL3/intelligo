# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Development server with HMR (port 5173)
npm run build      # Production build
npm run start      # Serve production build (port 3000)
npm run typecheck  # Run React Router typegen + tsc
npm run setup-db   # Create Appwrite database, collections & bucket (idempotent)
```

## Architecture

**Framework**: React Router 7 with SSR enabled (`react-router.config.ts` sets `ssr: true`)

**Stack**:
- React 19 + React Router 7 (file-based routing via `app/routes.ts`)
- TailwindCSS 4 (Vite plugin, configured in `app/app.css`)
- Appwrite (BaaS) via `node-appwrite` SDK — server-side only
- TypeScript strict mode; path alias `~/*` → `./app/*`

**Key files**:
- `app/routes.ts` — central route config (React Router v7 API, not file-based auto-discovery)
- `app/root.tsx` — root layout with `<Outlet />`, error boundary, global styles
- `app/lib/appwrite.server.ts` — two Appwrite client factories: `createAdminClient()` (API key, for data operations) and `createSessionClient(session)` (user session, for auth checks)
- `app/lib/auth.server.ts` — `requireUser(request)` guard; redirects to `/login` if no valid session
- `app/lib/session.server.ts` — cookie-based session helpers (reads/writes `appwrite-session` cookie)
- `app/lib/db.server.ts` — all Appwrite database/storage CRUD (subchapters, content blocks, file uploads)
- `app/lib/topics.ts` — hardcoded topic list (not in Appwrite); shared by client and server

**Routing pattern**: Add routes by registering them in `app/routes.ts` using `index()`, `route()`, or `layout()` from `@react-router/dev/routes`, then create the corresponding file under `app/routes/`.

**Data model** (Appwrite database `intelligo`):
- `subchapters` collection — fields: `topicId`, `title`, `order`
- `content_blocks` collection — fields: `subchapterId`, `type`, `content`, `order`
- `media` storage bucket — images only, 30 MB max
- Topics are hardcoded in `app/lib/topics.ts`, not stored in Appwrite

**Auth pattern**: Session token stored in `appwrite-session` HttpOnly cookie. Use `requireUser(request)` in loaders/actions to gate authenticated routes — it returns `{ user, isAdmin }`.

**Server/client split**: Files ending in `.server.ts` are excluded from the client bundle. Appwrite SDK calls must stay in server-only files or inside `loader`/`action` functions.

## Environment Variables

```
APPWRITE_ENDPOINT=
APPWRITE_PROJECT_ID=
APPWRITE_API_KEY=
```
