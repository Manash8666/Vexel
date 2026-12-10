# VEXEL

**Browser-native visual web & app builder combining the power of Framer, Webflow, and Linear.**

VEXEL is a commercial, multi-tenant SaaS visual website and web-app builder engineered from four permissively-licensed open-source projects: Ycode (MIT), Onlook (Apache-2.0), Puck (MIT), and Nordcraft (Apache-2.0).

---

## Core Architecture

- **Platform:** Next.js App Router (pure browser SaaS, no desktop wrappers)
- **AI Engine:** Google Gemini (2.5 Flash/Pro) as default + open-source model router (Ollama, OpenRouter, Groq) + BYOK vault
- **Database:** Supabase (PostgreSQL + Auth + RLS)
- **Storage:** Cloudflare R2 (zero-egress media CDN) + Supabase Storage fallback
- **Payments:** Dual gateway (Razorpay for India/UPI + Stripe for global)
- **Publishing:** Instant edge deployment to `[project].vexel.app` + custom domains via Next.js Middleware

---

## Key Features

### 1. Infinite Multi-Viewport Canvas (from Onlook)
- Pan/zoom workspace rendering Desktop, Tablet, and Mobile frames side-by-side
- Double-click inline element selection with floating AI prompt bar
- Live Tailwind class mutations via Gemini + open-source models

### 2. Schema-Locked "Client Mode" (from Puck)
- Toggle between Studio Mode (full CSS/Tailwind control) and Client Mode (safe prop-based editing)
- Live WCAG & SEO heading hierarchy analyzer
- Strictly typed component prop forms prevent layout breakage

### 3. Reactive State & Formula Engine (from Nordcraft)
- Client-side state variables and computed expressions
- Conditional visibility and multi-step interactions
- Visual CSS parser with reactive formula evaluator

### 4. Native CMS & Localization (from Ycode)
- Built-in headless CMS with multi-language support
- Form builders and collection management
- MCP server for AI assistant integration

---

## Project Structure

```
vexel/
├── _staging/                    # Stripped & rebranded upstream code
│   ├── ycode/                  # Base codebase (MIT)
│   ├── onlook/                 # Canvas/AI engine (Apache-2.0, Electron removed)
│   ├── puck/                   # Schema editor (MIT)
│   └── nordcraft/              # Formula engine (Apache-2.0)
├── packages/                    # @vexel/* monorepo packages (Phase 2+)
├── apps/                        # Web apps (studio, landing) (Phase 2+)
├── supabase/                    # Multi-tenant schema (Phase 2+)
├── THIRD_PARTY_LICENSES.txt     # Consolidated MIT + Apache-2.0 notices
└── README.md                    # This file
```

---

## Development Phases

### ✅ Phase 1: Repository Cloning & Sanitization (Complete)
- Cloned 4 upstream repos (7,621 total files)
- Stripped all Git history, CI/CD, telemetry, and Electron wrappers
- Rebranded 1,589 files: `ycode|onlook|puck|nordcraft` → `vexel`
- Consolidated all license texts into `THIRD_PARTY_LICENSES.txt`

### 🚀 Phase 2: Multi-Tenant SaaS & Billing (In Progress)
- Multi-tenant Supabase schema (`workspaces`, `workspace_members`, `projects`, RLS)
- Edge domain routing for `[slug].vexel.app` + custom domains
- Dual payment gateway (Razorpay + Stripe) with plan enforcement

### 🔮 Phase 3: Core Engine Integration
- Extract & refactor Onlook canvas → `@vexel/canvas`
- Extract Puck schema editor → `@vexel/editor`
- Extract Nordcraft formulas → `@vexel/core`
- Build unified `@vexel/ai` provider (Gemini + BYOK vault)

### 🎨 Phase 4: God-Tier UI/UX
- Dark glassmorphic shell (`bg-zinc-950/85 backdrop-blur-xl`)
- 60fps Motion spring physics (`stiffness: 420, damping: 32`)
- Geist + JetBrains Mono typography, 8pt spatial grid
- Global `Cmd+K` command palette, keyboard-first navigation

---

## UI/UX Standards

### Design Principles
- Match Framer, Webflow, and Linear polish
- Zero layout shift, 60fps animations
- Dark glassmorphic editor with `border-white/[0.08]`
- Strict 8pt spatial grid system

### Typography
- **UI:** Geist (system font stack)
- **Code:** JetBrains Mono (CSS/formulas)

### Icons
- Exclusively `lucide-react` (MIT-licensed)
- Custom VEXEL geometric SVG logo

### Banned AI Copy Clichés
Never use: *"Unleash", "Elevate", "Seamless", "Revolutionize", "Magic", "Delve"*

Keep controls crisp and active: `Publish`, `Bind State`, `Add Frame`

---

## Code Quality Rules

- **TypeScript:** `strict: true`, zero `any` types
- **No Stubs:** Zero `// TODO` or `// ... existing code` placeholders
- **Modular:** Reject bloated wrappers, redundant `useEffect` chains, dead code
- **Verified:** Run `tsc --noEmit` and `next build` after every milestone until exit code `0`

---

## License & Attribution

VEXEL is built upon four open-source projects. All original copyright notices are preserved in `THIRD_PARTY_LICENSES.txt` as required by their MIT and Apache-2.0 licenses:

1. **Ycode** (MIT) - https://github.com/ycode/ycode
2. **Onlook** (Apache-2.0) - https://github.com/onlook-dev/onlook
3. **Puck** (MIT) - https://github.com/measuredco/puck
4. **Nordcraft** (Apache-2.0) - https://github.com/nordcraftengine/nordcraft

---

## Get Started

```bash
# Phase 1 is complete - repos sanitized and rebranded
# Phase 2 begins with multi-tenant architecture setup

# 1. Install dependencies (once monorepo is structured)
pnpm install

# 2. Set up Supabase (Phase 2)
# Configure database and auth

# 3. Run development server (Phase 3+)
pnpm dev
```

---

**Current Status:** Phase 1 Complete ✓ | Phase 2 Starting → Multi-tenant SaaS architecture
