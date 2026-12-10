---
inclusion: auto
name: vexel-architect
description: Activate when working on any VEXEL platform code, architecture decisions, UI/UX, branding, database schema, billing, publishing, or AI engine integration.
---

# VEXEL Architect Rules (Active in this workspace)

This workspace is the **VEXEL** no-code SaaS platform (`@vexel/*`). All rules from `.agent/skills/vexel-architect/SKILL.md` are enforced. Key non-negotiables:

- **Stack:** Next.js App Router (browser SaaS only — no Electron, no desktop wrappers)
- **AI:** Gemini 2.5 Flash/Pro as default; Ollama / OpenRouter / Groq as free-tier alternates; BYOK vault for user keys
- **DB/Auth/Storage:** Supabase (PostgreSQL + RLS + Auth) + Cloudflare R2 for media
- **Payments:** Razorpay (India) + Stripe (global)
- **Brand:** VEXEL / `@vexel/*` / `VEXEL_` env prefix — zero upstream brand leakage
- **Code quality:** `strict: true`, zero `any`, zero stubs, zero `// TODO`, compile-clean at every milestone
- **UI standard:** Dark glassmorphic shell, Geist + JetBrains Mono, 8pt grid, 60fps Motion springs
- **Banned copy:** "Unleash", "Elevate", "Seamless", "Revolutionize", "Magic", "Delve"

See full directive: `#[[file:.agent/skills/vexel-architect/SKILL.md]]`
See master build prompt: `#[[file:.agent/skills/vexel-architect/MASTER_BUILD_PROMPT.md]]`
