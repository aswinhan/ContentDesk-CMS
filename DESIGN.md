---
version: "2.0"
name: "ContentDesk CMS"
description: "Soft Industrial Clarity (v2) — Unified Internal Headless CMS & AI Localization Hub blending ABB Red precision, a 3-zone floating rounded sidebar, soft pastel KPI cards, and interactive look-away login across Light and Soft Dark modes."
colors:
  primary: "#E0000D"
  primary-hover: "#C2000B"
  brand-red: "#FF000F"
  brand-soft: "#FDECEF"
  brand-soft-text: "#B8000A"
  on-primary: "#FFFFFF"
  secondary: "#1A1D21"
  tertiary: "#2B59C3"
  neutral: "#5B6370"
  canvas: "#F0F2F4"
  surface: "#FFFFFF"
  surface-elevated: "#FFFFFF"
  surface-subtle: "#F4F5F7"
  surface-hover: "#EAECEF"
  on-surface: "#14171A"
  text-primary: "#14171A"
  text-secondary: "#5B6370"
  text-muted: "#87909E"
  border-subtle: "#E6E8EC"
  border-strong: "#D0D5DD"
  chip-active-bg: "#1A1D21"
  chip-active-text: "#FFFFFF"
  error: "#E0000D"
  dark-canvas: "#131518"
  dark-surface: "#1B1E23"
  dark-elevated: "#21252C"
  dark-subtle: "#23272F"
  dark-hover: "#2B303A"
  dark-border-subtle: "#2A2F38"
  dark-border-strong: "#3A414E"
  dark-text-primary: "#E6EAF0"
  dark-text-secondary: "#9CA4B2"
  dark-text-muted: "#6E7785"
  dark-primary: "#E52B36"
  dark-primary-hover: "#F2444F"
  dark-brand-soft: "#331A1D"
  dark-brand-soft-text: "#FF8A91"
  kpi-mint-bg: "#DCF1EC"
  kpi-mint-text: "#0F766E"
  kpi-peach-bg: "#FBE5DA"
  kpi-peach-text: "#C25632"
  kpi-cream-bg: "#F9EECA"
  kpi-cream-text: "#A16207"
  kpi-sky-bg: "#E1E9FB"
  kpi-sky-text: "#2B59C3"
  dark-kpi-mint-bg: "#172725"
  dark-kpi-mint-text: "#6CE5D5"
  dark-kpi-peach-bg: "#2A1F1C"
  dark-kpi-peach-text: "#F7B494"
  dark-kpi-cream-bg: "#282317"
  dark-kpi-cream-text: "#F5CE6E"
  dark-kpi-sky-bg: "#192233"
  dark-kpi-sky-text: "#94B9FA"
  status-published: "#10B981"
  status-approved: "#3B82F6"
  status-draft: "#D97706"
  status-review: "#EA580C"
  status-error: "#E0000D"
  status-missing: "#64748B"
  login-stage-bg: "#EEF0F4"
  dark-login-stage-bg: "#22262E"
  char-slate: "#64748B"
  char-coral: "#E53945"
  char-graphite: "#262B33"
  char-ochre: "#EAB308"
typography:
  headline-display:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  headline-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  headline-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.015em"
  body-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.01em"
  body-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  body-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  label-lg:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0em"
  label-md:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.005em"
  label-sm:
    fontFamily: "Plus Jakarta Sans"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.06em"
  code-sm:
    fontFamily: "JetBrains Mono"
    fontSize: "12.5px"
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: "0em"
rounded:
  none: "0px"
  sm: "8px"
  md: "12px"
  lg: "14px"
  xl: "16px"
  card: "20px"
  modal: "24px"
  full: "9999px"
spacing:
  base: "4px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
  gutter: "16px"
  margin: "24px"
  sidebar-expanded: "260px"
  sidebar-collapsed: "76px"
  sidebar-inset: "12px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    padding: "{spacing.md}"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    padding: "{spacing.md}"
    height: "40px"
  sidebar-shell:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.card}"
    padding: "{spacing.lg}"
    width: "{spacing.sidebar-expanded}"
  sidebar-item-active:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.full}"
    padding: "{spacing.md}"
    height: "42px"
  sidebar-subitem-active:
    backgroundColor: "{colors.brand-soft}"
    textColor: "{colors.brand-soft-text}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    padding: "{spacing.sm}"
  card-surface:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.card}"
    padding: "{spacing.xl}"
  kpi-card-mint:
    backgroundColor: "{colors.kpi-mint-bg}"
    textColor: "{colors.kpi-mint-text}"
    rounded: "{rounded.card}"
    padding: "{spacing.xl}"
  kpi-card-peach:
    backgroundColor: "{colors.kpi-peach-bg}"
    textColor: "{colors.kpi-peach-text}"
    rounded: "{rounded.card}"
    padding: "{spacing.xl}"
  kpi-card-cream:
    backgroundColor: "{colors.kpi-cream-bg}"
    textColor: "{colors.kpi-cream-text}"
    rounded: "{rounded.card}"
    padding: "{spacing.xl}"
  kpi-card-sky:
    backgroundColor: "{colors.kpi-sky-bg}"
    textColor: "{colors.kpi-sky-text}"
    rounded: "{rounded.card}"
    padding: "{spacing.xl}"
  input-field:
    backgroundColor: "{colors.surface-subtle}"
    textColor: "{colors.text-primary}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
    height: "42px"
  filter-chip-active:
    backgroundColor: "{colors.chip-active-bg}"
    textColor: "{colors.chip-active-text}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: "{spacing.sm}"
    height: "32px"
  modal-dialog:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.modal}"
    padding: "{spacing.2xl}"
    width: "560px"
  toast-card:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.xl}"
    padding: "{spacing.lg}"
    width: "380px"
  production-hotfix-banner:
    backgroundColor: "{colors.brand-soft}"
    textColor: "{colors.brand-soft-text}"
    typography: "{typography.label-md}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
---

# ContentDesk CMS — Design System Specification (Soft Industrial Clarity v2)

## Overview

ContentDesk CMS is an internal corporate Headless CMS and AI Localization Hub built around a clean **Soft Industrial Clarity (v2)** aesthetic. It unifies structured multilingual `StaticText` management, localized `Images (SVG Only)` custody, AI-assisted translation with deterministic symbol protection, human LQA review queues, zero-downtime Active Production alias switching, Strict-Hide Two-Layer RBAC, SHA-256 audit diffs, and SQL Server 2025 ZSTD backup administration into a single calm, uniform interface.

- **Visual DNA:** Floating pure-white rounded cards (`20px` radius) and a 3-zone collapsible white floating sidebar set over a calm stone-mist canvas (`#F0F2F4`), energized by ABB Red (`#E0000D` / `#FF000F`) primary actions and four soft pastel KPI washes (Mint, Peach, Butter Cream, Periwinkle Sky).
- **Product Tone:** Approachable, organized, tactile, and ultra-legible for daily work across Projects (`Zelda`, `GoSelect`, `Servo`), Environments (`dev`, `stage`, `prod-v1`, `prod-v2`), and Containers.
- **Core Rule of Uniformity:** Zero sharp edges anywhere in the application. Every screen shares the exact same floating shell, 3-element top context bar, pill CTAs, charcoal active filter chips, pastel KPI strips, rounded inputs, soft shadows, and seamless Light / Soft Dark Mode parity.
- **Domain Identity:** Strictly internal corporate workspace (`@in.abb.com` database authentication; zero external Google, GitHub, or Microsoft SSO).

---

## Colors (Strict 60:30:10 Discipline)

- **60% Dominant Calm Surfaces:** Neutral stone-mist app canvas (`#F0F2F4` light / `#131518` dark) and pure-white / matte-graphite floating containers (`#FFFFFF` light / `#1B1E23` dark).
- **30% Structural Hierarchy:** Soft filled inputs (`#F4F5F7` / `#23272F`), hairline dividers (`#E6E8EC` / `#2A2F38`), clear neutral typography ramp, soft charcoal active filter chips (`#1A1D21` / `#E6EAF0`), and soft pastel KPI card washes.
- **10% Focused ABB Red Accent:** ABB Red (`#E0000D` light / `#E52B36` dark; brand mark `#FF000F`) is reserved strictly for primary pill CTAs, the active sidebar pill, active tab underlines, live notification dots, toggle switches, and focus rings.

### Light Mode & Soft Dark Mode Core Tokens

| Ratio | Semantic Role | Light Mode | Soft Dark Mode | Applied Usage |
| :--- | :--- | :--- | :--- | :--- |
| 60% | App Canvas | `#F0F2F4` | `#131518` | Outer background behind floating sidebar & cards |
| 60% | Floating Surface | `#FFFFFF` | `#1B1E23` | Floating sidebar, primary cards, tables, editors |
| 60% | Elevated Surface | `#FFFFFF` | `#21252C` | Modals, popovers, dropdowns, toast cards |
| 30% | Subtle Input / Well | `#F4F5F7` | `#23272F` | Text inputs, search wells, segmented tracks, SVG frames |
| 30% | Hover / Neutral Pill | `#EAECEF` | `#2B303A` | Table row hover, inactive pills, icon button hover |
| 30% | Subtle Border | `#E6E8EC` | `#2A2F38` | Card outlines, input borders, table row hairlines |
| 30% | Strong Border | `#D0D5DD` | `#3A414E` | Active inputs, hover outlines, sticky dividers |
| 30% | Primary Text | `#14171A` | `#E6EAF0` | Page titles, KPI values, primary copy (no harsh pure white in dark) |
| 30% | Secondary Text | `#5B6370` | `#9CA4B2` | Subtitles, nav labels, table metadata |
| 30% | Muted Text | `#87909E` | `#6E7785` | Placeholders, timestamps, section headers |
| 30% | Active Filter Pill | `#1A1D21` (text `#FFFFFF`) | `#E6EAF0` (text `#14171A`) | Selected filter chips (keeps ABB Red in 10% budget) |
| 10% | ABB Brand Red | `#FF000F` | `#E52B36` | Brand icon badge, live alert accents, focus rings |
| 10% | Primary Action Fill | `#E0000D` (hover `#C2000B`) | `#E52B36` (hover `#F2444F`) | Primary pill buttons, active sidebar pill, active toggles |
| 10% | ABB Red Soft Wash | `#FDECEF` (text `#B8000A`) | `#331A1D` (text `#FF8A91`) | Active sub-nav item, Live Hotfix banner, QA error pills |

### Soft Pastel KPI Card Palette (Blended Light & Velvet Dark)

Every KPI strip uses 4 soft, non-straining pastel fills with a crisp rounded icon tile (`36px × 36px`, `12px` radius) in the top-right corner:

| Slot | Semantic Meaning | Light Fill | Light Icon Tile | Light Text/Accent | Soft Dark Fill | Dark Icon Tile | Dark Text/Accent |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Published / Healthy / Done | `#DCF1EC` (Soft Mint) | `#FFFFFF` | `#0F766E` | `#172725` | `#203633` | `#6CE5D5` |
| 2 | Pending LQA / Needs Review | `#FBE5DA` (Soft Peach) | `#FFFFFF` | `#C25632` | `#2A1F1C` | `#382824` | `#F7B494` |
| 3 | AI Drafts / Savings / Cache | `#F9EECA` (Soft Cream) | `#FFFFFF` | `#A16207` | `#282317` | `#352E1E` | `#F5CE6E` |
| 4 | Projects / Active Keys / SVGs | `#E1E9FB` (Soft Sky) | `#FFFFFF` | `#2B59C3` | `#192233` | `#222E44` | `#94B9FA` |

### Domain Status Pills & Dark Mode Comfort Rules
- **Published / Active Production:** Mint fill (`#DCF1EC` / `#172725`) + Emerald dot (`#10B981`).
- **Approved:** Sky fill (`#E1E9FB` / `#192233`) + Blue dot (`#3B82F6`).
- **AI Draft / Cloning / Syncing:** Cream fill (`#F9EECA` / `#282317`) + Amber dot (`#D97706`).
- **Needs Review / Outdated:** Peach fill (`#FBE5DA` / `#2A1F1C`) + Coral dot (`#EA580C`).
- **Rule QA Error / Live Prod Warning:** Soft Red fill (`#FDECEF` / `#331A1D`) + ABB Red dot (`#E0000D` / `#E52B36`).
- **Missing (`en-US` Fallback Active):** Neutral fill (`#EAECEF` / `#2B303A`) + Slate dot (`#64748B`).
- **Soft Dark Mode Guarantee:** Never use pure `#000000` backgrounds or stark `#FFFFFF` body copy. Layer matte graphite tones (`#131518` → `#1B1E23` → `#21252C`) with subtle `1px` inner highlight edges (`rgba(255,255,255,0.06)`).

---

## Typography

- **Primary UI Font:** `'Plus Jakarta Sans', 'ABBvoice', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif`
- **Monospace Font:** `'JetBrains Mono', 'Fira Code', monospace` — mandatory for dot-notation Key IDs (`wizard.torque.formula_hint`), `{placeholders}`, protected math/Greek symbols (`π, λ, Ω, Δ`), ISO locale codes (`en-US`, `de-DE`), API tokens, and SHA-256 hashes.
- **Tabular Numerals:** Apply `font-variant-numeric: tabular-nums` to all KPI figures, percentages, character counters (`64 / 65`), LQA confidence scores (`96%`), and audit timestamps.

| Token | Size | Weight | Line Height | Tracking | Applied To |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `headline-display` | `28px` | `700` | `1.15` | `-0.025em` | Hero KPI numbers inside pastel cards |
| `headline-lg` | `26px` | `700` | `1.25` | `-0.02em` | Main screen titles (`Good morning, Aswin`, `Projects`, `Containers`) |
| `headline-md` | `18px` | `600` | `1.35` | `-0.015em` | Modal titles, section headers, settings panels |
| `body-lg` | `15px` | `600` | `1.40` | `-0.01em` | Project cards (`Zelda`, `GoSelect`, `Servo`), Container & Role titles |
| `body-md` | `14px` | `400` | `1.50` | `0` | Table text, StaticText editor copy, descriptions |
| `body-sm` | `13px` | `400` | `1.45` | `0` | Subtitles, metadata, helper notes, toast descriptions |
| `label-lg` | `14px` | `600` | `1.30` | `0` | Primary modal titles, tab labels |
| `label-md` | `13px` | `600` | `1.30` | `0.005em` | Pill buttons, form labels, sidebar links |
| `label-sm` | `11px` | `600` | `1.30` | `0.06em` | Uppercase sidebar section headers (`WORKSPACE`, `ADMIN`), table headers, badges |
| `code-sm` | `12.5px` | `500` | `1.45` | `0` | Keys, `{variables}`, protected symbols, ISO codes, SHA-256 hashes |

---

## Layout & Global App Shell Anatomy

ContentDesk CMS uses a **Floating Shell + Fluid Content Canvas** built on a strict `4px` spacing scale (`4, 8, 12, 16, 20, 24, 32px`).

### 1. Floating Collapsible Left Sidebar (`260px` expanded / `76px` collapsed)
Structured as a **fixed-height 3-zone flex column** floating `12px` inset from the viewport edges inside a `20px` rounded surface (`#FFFFFF` light / `#1B1E23` dark), with **Strict-Hide RBAC** omitting unauthorized links and empty group headers completely:
- **Zone 1 (`shrink-0` Pinned Header):** `36px` ABB Red rounded brand badge (`10px` radius) + `ContentDesk` title & `CMS & Localization` subtitle + `32px` rounded Collapse Toggle button.
- **Zone 2 (`flex-1 min-h-0 overflow-y-auto` Scrollable Navigation):**
  - `WORKSPACE`: Dashboard, Projects (expandable assigned-only tree), Environments, Containers, LQA Review Queue (red numeric pill synced 1:1 with live queue), Excel Import, Language Hub.
  - `DELIVERY`: Delivery & Exports, API & Webhooks.
  - `ADMINISTRATION`: Master Data & AI (Admin), Users & RBAC (Admin), Activity Audit (Scoped), Database Backup (Admin).
- **Zone 3 (`shrink-0` Pinned Footer — never clips off-screen):** Compact Live Scope Pill (`Active Prod`), Dark mode toggle row, and User Profile card (canonical avatar initials, name, role subtitle, sign-out button).
- **Collapsible Mini-Rail (`76px`):** Labels fade smoothly; icons center in `44px` rounded pills; active icon stays solid ABB Red; hovering reveals right-aligned dark tooltips.

### 2. Floating Top Context Bar (`64px` height — STRICTLY 3 Elements Only)
- **Left:** Clickable hierarchy Breadcrumbs (`ContentDesk / Zelda / stage / Containers`) used alongside the sidebar Projects tree and Environments for context switching.
- **Center:** Clean floating scoped search pill (`Search projects, keys, SVGs...`, `9999px` radius) with **no** visible `"Cmd+K"` or `"Ctrl+K"` shortcut badge inside the input.
- **Right:** Circular Scoped Notification Bell (`40px`, strictly filtered to assigned projects/role; hides unread counter dot when count is `0`).
- **Rule:** Never place Project/Environment switcher pills, quick review count chips, or duplicate red primary CTA buttons inside the Top Context Bar. Primary CTAs belong strictly once inside each page header.

### 3. Main Content Area
Centered `max-width: 1440px`, outer padding `24px`, section vertical gap `20px`, card grid gutter `16px`. Standard rhythm: Page Title + Single Primary Header CTA → Underlined Tab Strip (where applicable) → 4-Column Soft Pastel KPI Strip → Main Floating `20px` Content Card(s) / Grid / Table.

---

## Elevation, Depth & Shapes

| Level | Light Mode Shadow | Soft Dark Mode Shadow | Usage |
| :--- | :--- | :--- | :--- |
| Flat | `none` | `none` | Inputs, table rows, nested subtle wells |
| Resting Card | `0 1px 3px rgba(16,24,40,0.04), 0 4px 14px rgba(16,24,40,0.03)` | `0 2px 8px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.04)` | Floating sidebar, main content cards, KPI cards |
| Hover Lift | `0 6px 20px rgba(16,24,40,0.07), 0 2px 6px rgba(16,24,40,0.04)` | `0 8px 24px rgba(0,0,0,0.34), inset 0 1px 0 rgba(255,255,255,0.07)` | Hovered Project, Container, KPI, and SVG cards |
| Floating UI | `0 12px 32px rgba(16,24,40,0.10), 0 2px 8px rgba(16,24,40,0.05)` | `0 14px 36px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.08)` | Popovers, dropdowns, tooltips, toast notifications |
| Modal Dialog | `0 24px 56px rgba(16,24,40,0.16), 0 6px 16px rgba(16,24,40,0.06)` | `0 28px 64px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,255,255,0.09)` | Modals, Huddle Login Card, Audit Diff Inspector |
| Brand CTA Glow | `0 6px 18px rgba(224,0,13,0.22)` | `0 6px 20px rgba(229,43,54,0.30)` | Primary ABB Red pill CTA hover state |

- **Zero Sharp Corners Geometry:** `24px` (modals, login split card, mobile bottom sheets), `20px` (floating sidebar, KPI cards, Project/Container/Table panels), `16px` (popovers, toasts, diff wells, SVG preview frames), `14px` (nested list items, SVG wells, Live Hotfix banner, sidebar status box), `12px` (form inputs, dropdowns, `36px` icon squircles, active sub-items), `9999px` (all pill buttons, active nav pills, filter chips, badges, switches, avatars, progress bars).

---

## Core Components & Iconography

1. **Huddle-Inspired Interactive Sign-In & Sign-Up Card:** Centered `920px × 560px` split card (`24px` radius). Left stage (`48%`) houses 4 ABB-harmonized geometric characters (`#64748B`, `#E53945`, `#262B33`, `#EAB308`) that track cursor/email input and smoothly look away (`320ms` spring ease) when typing passwords. Right panel (`52%`) delivers `@in.abb.com` login/self-signup with zero external SSO buttons.
2. **Soft Pastel KPI Cards:** `20px` radius, `20px` padding, `36px` rounded icon tile, `28px` tabular metric, hover lift (`translateY(-2px)` + icon scale `1.06`).
3. **Buttons, Filter Chips & Underlined Tabs:** Full-pill (`9999px`) ABB Red primary CTAs, bordered neutral secondary CTAs, high-contrast charcoal active filter chips (`#1A1D21` / `#E6EAF0`), and sliding `2.5px` ABB Red underlined tabs.
4. **Uniform Project, Container & SVG Cards:** Every Project card uses one uniform `FolderKanban` icon; every Container card uses one uniform `Box` icon. SVG cards render sanitized vector schematics over subtle preview wells with SHA-256 checksums and click-to-zoom comparison.
5. **Enterprise Data Tables & Live Hotfix Banner:** `54px` comfortable row height, monospace Key IDs, inline soft-tinted locked-token chips for `{placeholders}` and `π, λ, Ω, Δ`, and a pinned soft-red Live Production Hotfix Banner whenever Admin or Manager edits Active Production directly.
6. **Modals, Tooltips & Toast Stack:** `24px` modals over blurred scrim (`rgba(15,18,22,0.36)`, `backdrop-filter: blur(5px)`), sticky header/footer in Audit Diff Inspector, high-contrast `AppTooltip`, and bottom-right toast stack with animated ABB Red Async Progress Toasts.
7. **Iconography:** `lucide-react` icons **only**, uniform `1.75px` stroke weight (`16px` controls, `18px` sidebar nav, `20px` KPI/toast tiles, `24px` modal headers & empty states).

---

## Do's and Don'ts

### Do's
- **DO** maintain strict 60:30:10 balance so ABB Red (`#E0000D` / `#E52B36`) stands out effortlessly as the sole primary action color.
- **DO** apply generous rounded corners uniformly (`24px` modals, `20px` floating sidebar & cards, `12px` inputs, `9999px` pill buttons & chips).
- **DO** use charcoal (`#1A1D21` light / `#E6EAF0` dark) for active filter chips so red stays reserved for CTAs, active nav, and alerts.
- **DO** keep the floating sidebar 3-zone pinned and pure white (`#FFFFFF`) in Light Mode / matte graphite (`#1B1E23`) in Soft Dark Mode.
- **DO** keep the Top Context Bar strictly to Breadcrumbs + Clean Search + Scoped Notification Bell.
- **DO** render dot-notation keys, `{placeholders}`, protected math/Greek symbols, ISO codes, and SHA-256 hashes in `JetBrains Mono`.
- **DO** enforce domain rules visibly: mandatory `en-US` indicator, automatic `en-US` fallback pill, zero external SSO, no AI model dropdown outside Admin Screen 13, and Strict-Hide RBAC.

### Don'ts
- **DON'T** use sharp square corners (`0px–4px`), dark indigo/navy, or sea-glass green as primary brand accents.
- **DON'T** use pure `#000000` backgrounds or glaring `#FFFFFF` body text in Dark Mode.
- **DON'T** place Project/Environment switcher pills, quick review count chips, duplicate primary CTA buttons, or a `"Cmd+K"` / `"Ctrl+K"` badge inside the Top Context Bar.
- **DON'T** flood cards, headers, or table rows with large solid ABB Red fills.
- **DON'T** include Google, GitHub, Microsoft, or third-party SSO buttons on Sign-In or Sign-Up screens.
- **DON'T** use raw hex color values inside `src/features/**`, native `alert()`/`confirm()`, or unstyled browser scrollbars.

---

## Micro-Interactions, Motion & Responsive Breakpoints

- **Spring Glide:** `cubic-bezier(0.22, 1, 0.36, 1)` (`240ms–320ms`) for entrances, sidebar collapse (`260px ↔ 76px`), modals, drawers, and Huddle characters.
- **Tactile Snap:** `cubic-bezier(0.2, 0, 0, 1)` (`120ms–180ms`) for hovers, pill press (`scale 0.97`, `90ms`), sliding `2.5px` tab underlines (`200ms`), and toggle switches (`180ms`).
- **Reduced Motion:** Globally honor `@media (prefers-reduced-motion: reduce)` by disabling transforms and retaining crisp opacity transitions.

| Breakpoint | Shell & Navigation | Grid, Table & Modal Adaptation |
| :--- | :--- | :--- |
| Desktop (`>= 1280px`) | 3-zone floating `260px` sidebar (collapsible to `76px` rail) + 3-element top bar | 4-column pastel KPI strip, 3-column card grids, side-by-side Split Editors, Conflict Diffs & SVG comparisons |
| Tablet (`768px–1279px`) | Defaults to collapsed `76px` floating icon rail (expands smoothly on click) | Balanced `2×2` pastel KPI grid, 2-column card grids, horizontally scrollable tables with sticky Key ID & Actions |
| Mobile (`< 768px`) | Compact `56px` floating top bar + rounded slide-over drawer (`0 24px 24px 0`) | Stacked horizontal KPI cards, Data Tables convert to tappable Mobile Key Cards, Split Editors switch to Source/Target tabs, `24px` top-rounded Bottom Sheets (`>= 44px` touch targets) |
