# Frontend Ownership Split & Integration Plan

> **Status:** Week 1 Agreement Document (Dec 4 – Dec 10, 2026)  
> **Owners:** Pradosh (`@PRODHOSH`, Frontend Lead), Anas Arfeen (`@Anasarfeen123`), Udarsh Goyal (`@udarshcodes`)

Per the Team Weekly Plan, **Pradosh** is the main frontend owner while **Anas** and **Udarsh** own clearly separated slices so work does not overlap or conflict.

---

## 1. Current Baseline in `frontend/`

Already implemented in `frontend/` (Next.js App Router + React 19 + Tailwind CSS v4):
- `app/page.tsx` — landing page shell
- `app/(auth)/login/page.tsx`, `signup/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx` — UI-only auth pages
- `components/auth/*` — `auth-forms.tsx`, `auth-shell.tsx`, `auth-heading.tsx`, `fields.tsx`, `oauth-buttons.tsx`
- `components/brand/wordmark.tsx`, `components/ui/button-styles.ts`

---

## 2. Non-Overlapping Ownership Matrix

| Area | Owner | Scope & Deliverables | Target Paths in `frontend/` |
|---|---|---|---|
| **Core UI, Design System & Research Views** | **Pradosh** (`@PRODHOSH`) | UI component library, wireframes, research task submission page, discovered paper list, progress tracker layout, verification & reproduction report view UI, responsiveness & empty/loading/error states. | `components/ui/*`, `components/research/*`, `app/(app)/dashboard/*`, `app/(app)/jobs/[id]/page.tsx` (layout), `app/(app)/reports/[id]/page.tsx` (view) |
| **Auth Flow, Storage Screens & Staging Deploy** | **Anas** (`@Anasarfeen123`) | Wire `app/(auth)/*` and `components/auth/*` to Supabase Auth (JWT/OAuth, session state, token refresh, protected-route guard/middleware), PDF upload screen/dropzone wired to `/api/v1/storage/upload`, report/artifact download controls wired to `/api/v1/storage/artifacts/{id}`, staging deployment (Vercel). | `lib/supabase/*`, `lib/auth/*`, `middleware.ts`, `app/(auth)/*` (wiring), `components/auth/auth-forms.tsx` (wiring), `components/storage/*`, `app/(app)/upload/*` |
| **API Client Layer, Mock Server & Live Progress** | **Udarsh** (`@udarshcodes`) | Typed API client generated/aligned with FastAPI OpenAPI spec, local mock server/handlers for Week 2 UI dev, live job-progress hook/subscription (SSE or WebSocket), wiring Pradosh's report view to `/api/v1/research/jobs/{id}/report`. | `lib/api/*` (client, types, mock data/server), `hooks/use-job-progress.ts`, data wiring in `jobs/[id]` & `reports/[id]` |

---

## 3. Shared Boundaries & Handoffs

1. **Auth Token → API Client (`Anas` → `Udarsh`)**
   - Anas exposes `getAccessToken(): Promise<string | null>` from `lib/auth/session.ts`.
   - Udarsh's `lib/api/client.ts` injects `Authorization: Bearer <token>` on every `/api/v1/*` request and handles `401` redirects to `/login`.
2. **Component Library (`Pradosh` → `Anas` & `Udarsh`)**
   - Pradosh defines shared primitives in `components/ui/` (buttons, cards, badges, inputs, upload dropzone shell).
   - Anas uses those primitives for the PDF upload & artifact download components so styling stays consistent.
3. **Mock Data → Live API (`Pradosh` ↔ `Udarsh`)**
   - In Week 2, Pradosh builds interactive pages against TypeScript interfaces and mock JSON exported by Udarsh in `lib/api/types.ts` (matching [`api-contract.md`](api-contract.md)).
   - In Weeks 3–4, Udarsh swaps mock providers for live FastAPI endpoints without altering Pradosh's presentational component props.

---

## 4. Week 1 Sign-Off Checklist

- [ ] **Pradosh (`@PRODHOSH`)**: Confirm route structure (`(app)/dashboard`, `(app)/jobs/[id]`, `(app)/reports/[id]`, `(app)/upload`) and shared UI primitive names.
- [ ] **Udarsh (`@udarshcodes`)**: Confirm typed API client strategy (OpenAPI codegen vs hand-typed fetch wrapper) and SSE vs WebSocket for live progress.
- [ ] **Anas (`@Anasarfeen123`)**: Confirm Supabase Auth env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and protected-route behaviour.
