# VEXEL Master Build Prompt
> Activate the `vexel-architect` skill and enforce every rule across the entire build without exception.

## MISSION: ENGINEER "VEXEL" — BROWSER-NATIVE VISUAL WEB & APP BUILDER
We are building **VEXEL** (`@vexel/*`), a commercial, browser-based multi-tenant SaaS visual website and web-app builder (modeled on Framer & Webflow). Our primary core is **Ycode (MIT)**, upgraded with stripped, refactored architectural engines from **Onlook (Apache-2.0)**, **Puck (MIT)**, and **Nordcraft (Apache-2.0)**.

---

## PRE-ANSWERED ARCHITECTURAL SPECIFICATIONS (DO NOT PAUSE TO ASK)
All product decisions are locked below—proceed autonomously with full clarity:

1. **Platform Format:** Pure browser-based Next.js web SaaS (like Framer & Webflow). Discard all Electron/desktop code from Onlook; extract only browser-compatible React canvas, viewport, and inline-AI patterns.
2. **AI Engine & Model Routing (Zero Forced API Cost):**
   - Pre-wire **Google Gemini** (`gemini-2.5-flash` & `gemini-2.5-pro`) as the primary default engine via a unified `@vexel/ai` provider layer.
   - Pre-wire native support for **open-source & free-tier endpoints** (**Ollama** local models, **OpenRouter** free open-weights models, **Groq**) alongside a workspace **BYOK (Bring Your Own Key)** vault for users who want to connect their own Claude, OpenAI, or Gemini keys.
3. **Database, Auth & Media CDN:** Supabase (PostgreSQL + Auth + RLS) for projects, users, and CMS collections; **Cloudflare R2** (with local/Supabase fallback) for zero-egress media assets.
4. **Publishing & Export:** Dual output—instant edge publishing to `[project].vexel.app` + custom domains via Next.js Middleware, AND 1-click export to clean static HTML/CSS/JS or React + Tailwind components.
5. **Billing & Monetization:** Dual payment gateway architecture supporting **Razorpay** (India/UPI/Cards) and **Stripe** (Global) with workspace plan gating (Free, Pro, Agency).
6. **Collaboration & Versioning:** Single-editor real-time optimistic UI with persistent project version snapshots/rollbacks in PostgreSQL (no heavy CRDT server overhead required in v1).

---

## PHASE 1: REPO CLONING, TOTAL STRIPPING & REBRANDING TO VEXEL
1. **Clone & Stage:**
   - Initialize root workspace as **VEXEL** (`@vexel/studio`).
   - Clone `ycode/ycode` (MIT) as the base codebase, and clone `onlook-dev/onlook` (Apache-2.0), `puckeditor/puck` (MIT), and `nordcraftengine/nordcraft` (Apache-2.0) into `_staging/` for surgical extraction.
2. **Total Strip & Sanitization:**
   - Delete `.git`, `.github`, `.changeset`, telemetry/analytics scripts, Electron desktop folders, and proprietary brand/icon assets (including Onlook's Central Icons) across all repos.
   - Consolidate required raw MIT/Apache-2.0 copyright notices into `THIRD_PARTY_LICENSES.txt`.
   - Execute a complete codebase rename—replacing all occurrences of Ycode, Onlook, Puck, and Nordcraft across packages, DB tables, env vars (`VEXEL_*`), and UI copy with **VEXEL** (`@vexel/*`).
   - Remove `_staging/` once target modules are refactored into `@vexel/*`.

---

## PHASE 2: MULTI-TENANT SAAS, CUSTOM DOMAINS & BILLING
1. **Multi-Tenant Supabase Schema:** Upgrade single-tenant tables to support `workspaces`, `workspace_members` (`Owner`, `Designer`, `Client`), `projects`, and `project_snapshots` protected by strict PostgreSQL Row-Level Security (RLS).
2. **Edge Domain Routing:** Implement Next.js Middleware to route `[slug].vexel.app` subdomains and custom user domains (`customdomain.com`) to published VEXEL sites with instant cache invalidation on publish.
3. **Razorpay & Stripe Integration:** Build `@vexel/billing` with webhook handlers and plan enforcement (project limits, CMS item quotas, custom domain locks, and BYOK/Gemini AI routing).

---

## PHASE 3: CORE ENGINE UPGRADES (EXTRACT, REFACTOR, UNSLOP)
Integrate three flagship engines into VEXEL while preserving Ycode's native CMS, localization, forms, and MCP server:

1. **Infinite Multi-Viewport Canvas & Inline AI (Onlook Web Architecture):**
   - Upgrade the canvas to an infinite pan/zoom workspace rendering **Desktop, Tablet, and Mobile** frames side-by-side simultaneously.
   - Add double-click inline element selection with a floating glassmorphic **VEXEL AI** prompt bar wired to `@vexel/ai` (Gemini + Open-Source models) to mutate Tailwind classes, layout structure, and copy live on the canvas.
2. **Schema-Locked "Client Mode" & WCAG Guardrails (Puck Architecture):**
   - Build a header toggle switching between **Studio Mode** (full CSS/Tailwind control) and **Client Mode** (strictly typed component prop forms so clients can safely edit text, images, and variants without breaking layouts).
   - Add a live **WCAG & SEO Heading Hierarchy Analyzer** drawer in the right inspector.
3. **Reactive State & Formula Engine (Nordcraft Architecture):**
   - Port and refactor Nordcraft's reactive formula evaluator and visual CSS parser into `@vexel/core`, enabling client-side state variables, computed expressions, conditional visibility, and multi-step interactions.

---

## PHASE 4: GOD-TIER UI/UX & MICROCOPY OVERHAUL
- Redesign the entire VEXEL Studio shell with a dark glassmorphic UI (`bg-zinc-950/85 backdrop-blur-xl`, `border-white/[0.08]`), 60fps **Motion** spring transitions, `Geist` + `JetBrains Mono` typography, and a `Cmd+K` Command Palette.
- Scrub all UI strings and rewrite tooltips/empty states using crisp, zero-cliché UX copy.

---

## EXECUTION PROTOCOL
1. Begin immediately by inspecting the workspace and executing **Phase 1**—present the exact directory map, stripping checklist, and file plan first.
2. Wait for **"Proceed"** confirmation before writing or mutating files.
3. Zero placeholders, zero truncated code, and verify every milestone with `tsc --noEmit` and `next build` until exit code `0`.
