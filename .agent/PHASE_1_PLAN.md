# VEXEL Phase 1: Repository Stripping & Rebranding Plan

## STEP 1.1: Cloning Status ✓ COMPLETE

All four upstream repositories successfully cloned into `_staging/`:

```
_staging/
├── ycode/         # MIT License - Base codebase (1,475 files, 6.85 MB)
├── onlook/        # Apache-2.0 - Canvas & inline AI (3,473 files, 8.88 MB)
├── puck/          # MIT License - Schema-locked editing (1,153 files, 1.96 MB)
└── nordcraft/     # Apache-2.0 - Reactive formula engine (1,520 files, 1.96 MB)
```

---

## STEP 1.2: License Consolidation & Sanitization Checklist

For each repository in `_staging/`, execute this complete stripping protocol:

### A. Delete Upstream Branding & Infrastructure

**Files/Folders to Delete:**
- [ ] `.git/` (entire Git history)
- [ ] `.github/` (CI/CD workflows, issue templates, funding)
- [ ] `.changeset/` (version management)
- [ ] `README.md` (upstream project description)
- [ ] `CONTRIBUTING.md`
- [ ] `CODE_OF_CONDUCT.md`
- [ ] `SECURITY.md`
- [ ] `FUNDING.yml` or `.github/FUNDING.yml`
- [ ] `CHANGELOG.md` or `HISTORY.md`
- [ ] All Electron/desktop wrappers (Onlook only):
  - `apps/desktop/` or similar desktop binary folders
  - `electron-builder.yml`
  - `forge.config.js`
  - Any `node-pty`, `dmg`, or native binary dependencies
- [ ] Analytics/telemetry trackers:
  - PostHog SDK imports
  - Google Analytics
  - Sentry error tracking
  - Amplitude, Mixpanel, etc.

### B. Extract Original License Text

For each repo, copy the **RAW LICENSE file text** to preserve attribution:

1. **Ycode (`MIT`):**
   ```
   MIT License
   Copyright (c) 2026 Ycode
   [full text...]
   ```

2. **Onlook (`Apache-2.0`):**
   ```
   Apache License Version 2.0
   Copyright [year] [name]
   [full text...]
   ```

3. **Puck (`MIT`):**
   ```
   MIT License
   Copyright (c) [year] Measured Corporation Ltd
   [full text...]
   ```

4. **Nordcraft (`Apache-2.0`):**
   ```
   Apache License Version 2.0
   Copyright [year] nordcraft
   [full text...]
   ```

Consolidate all four into:
```
e:\Vexel No-Code Platform\THIRD_PARTY_LICENSES.txt
```

### C. Brand Name Scrubbing (Global Search & Replace)

Execute case-insensitive replacements across **all file types** (`.ts`, `.tsx`, `.js`, `.jsx`, `.json`, `.md`, `.sql`, `.yaml`, `.env.example`, comments):

| **Find (Case-Insensitive Regex)** | **Replace With** |
|------------------------------------|------------------|
| `\bycode\b` → `vexel` | (lowercase contexts) |
| `\bYcode\b` → `Vexel` | (title case) |
| `\bYCODE\b` → `VEXEL` | (env vars, constants) |
| `\bonlook\b` → `vexel` | |
| `\bOnlook\b` → `Vexel` | |
| `\bONLOOK\b` → `VEXEL` | |
| `\bpuck\b` → `vexel` | |
| `\bPuck\b` → `Vexel` | |
| `\bPUCK\b` → `VEXEL` | |
| `\bnordcraft\b` → `vexel` | |
| `\bNordcraft\b` → `Vexel` | |
| `\bNORDCRAFT\b` → `VEXEL` | |
| `@ycode/*` → `@vexel/*` | (npm scopes) |
| `@onlook/*` → `@vexel/*` | |
| `@puck/*` → `@vexel/*` | |
| `@nordcraft/*` → `@vexel/*` | |
| `ycode.com` → `vexel.app` | (domains) |
| `onlook.dev` → `vexel.app` | |
| `nordcraft.com` → `vexel.app` | |

**Key Locations:**
- `package.json` → `name`, `repository.url`, `bugs.url`, `homepage`
- `tsconfig.json` → `paths` aliases
- Database schema files → table names, enum values
- Supabase storage bucket names
- Environment variable prefixes (`YCODE_*` → `VEXEL_*`)
- UI strings, tooltips, error messages
- Comments and documentation

### D. Asset Replacement

**Delete & Replace:**
- [ ] `public/logo.svg`, `public/favicon.ico` → Replace with VEXEL geometric mark
- [ ] `public/images/` brand assets → Clean sweep
- [ ] `app-icon.png` or similar (Electron) → Remove entirely
- [ ] Onlook's proprietary "Central Icons" font/icon set → Replace with `lucide-react`
- [ ] Sound files (`success.mp3`, notification chimes) → Remove or replace

**Icon Strategy:**
- Use `lucide-react` (MIT-licensed) exclusively for all UI icons
- Create custom VEXEL logo as simple SVG geometric mark (no proprietary fonts)

---

## STEP 1.3: Directory Structure After Strip

After sanitization, the workspace root should look like:

```
e:\Vexel No-Code Platform\
├── .agent/                     # Kiro agent artifacts
│   ├── skills/vexel-architect/
│   └── PHASE_1_PLAN.md        # This file
├── .kiro/                      # Kiro workspace config
│   └── steering/vexel-architect.md
├── _staging/                   # Stripped upstream code
│   ├── ycode/                 # Base codebase (stripped)
│   ├── onlook/                # Canvas/AI engine (stripped, Electron removed)
│   ├── puck/                  # Schema editor (stripped)
│   └── nordcraft/             # Formula engine (stripped)
├── packages/                   # Future @vexel/* monorepo (Phase 2+)
├── apps/                       # Future web apps (studio, landing) (Phase 2+)
├── supabase/                   # Multi-tenant schema (Phase 2)
├── THIRD_PARTY_LICENSES.txt    # Consolidated MIT + Apache-2.0 notices
├── package.json                # Root monorepo config (Phase 2)
└── README.md                   # VEXEL project README (Phase 2)
```

---

## STEP 1.4: Verification Checklist

Before moving to Phase 2, confirm:

- [ ] All four repos in `_staging/` have `.git/` deleted
- [ ] All brand names (ycode, onlook, puck, nordcraft) replaced with `vexel` / `VEXEL` / `@vexel/*`
- [ ] All Electron/desktop code removed from Onlook
- [ ] All telemetry/analytics SDKs removed
- [ ] `THIRD_PARTY_LICENSES.txt` contains all four original license texts verbatim
- [ ] No upstream logos, favicons, or proprietary icons remain
- [ ] `lucide-react` is the only icon dependency
- [ ] Run `grep -ri "ycode\|onlook\|puck\|nordcraft" _staging/` → Zero matches (except in comments explaining origin)
- [ ] Run `grep -ri "posthog\|google-analytics\|sentry\|mixpanel" _staging/` → Zero matches

---

## STEP 1.5: Next Steps → Phase 2

Once stripping is complete and verified:
1. Begin merging `_staging/ycode/` as the base monorepo structure
2. Extract Onlook's browser canvas & inline AI components into `@vexel/canvas`
3. Extract Puck's schema editor into `@vexel/editor`
4. Extract Nordcraft's formula engine into `@vexel/core`
5. Upgrade Supabase schema to multi-tenant (workspaces, RLS)
6. Implement dual billing (Razorpay + Stripe)
7. Build unified `@vexel/ai` provider (Gemini default + BYOK vault)

---

**STATUS:** Step 1.1 Complete (Repos Cloned) → Ready for Step 1.2 (Sanitization) on user confirmation.
