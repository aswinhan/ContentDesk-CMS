# AGENTS.md — ContentDesk CMS Engineering & Architecture Rules

- **PROJECT:** ContentDesk CMS — Full-Stack (Soft Industrial Clarity v2 + .NET 10 Modular Monolith)
- **ROOT FOLDER:** `D:\Project\ContentDesk CMS`
- **FRONTEND APP:** `D:\Project\ContentDesk CMS\ui`
- **BACKEND SOLUTION:** `D:\Project\ContentDesk CMS\ContentDesk.slnx`
- **BACKEND PROJECTS:** `D:\Project\ContentDesk CMS\src` (`Common`, `Modules`, `AppHost`, `Host`, `ServiceDefaults`) & `D:\Project\ContentDesk CMS\tests`
- **POSTMAN SUITE:** `D:\Project\ContentDesk CMS\postman` (`ContentDesk_CMS.postman_collection.json` & local environment)
- **DESIGN CONTRACT:** `D:\Project\ContentDesk CMS\DESIGN.md` (strict source of truth)
- **GOOGLE STITCH PROTOTYPE:** https://stitch.google.com/projects/10381123861661825366 (Project ID: `10381123861661825366`)

---

## EXECUTION PHASE GUARDRAIL (STANDALONE BACKEND VERIFICATION — MANDATORY)

- **Current Status:** Milestones **M1–M3** (Frontend with MSW, 109 Vitest tests green) and **M4–M8 Part 1** (all 7 `.NET 10` backend modules, 8 ArchitectureTests, 61 UnitTests, 25 SQL Server 2025 & Redis IntegrationTests, Dev-only Swagger UI `/swagger`, and 117-request Postman suite) are complete.
- **Isolation Rule:** Keep `D:\Project\ContentDesk CMS\ui\**` **STRICTLY READ-ONLY** while standalone backend & Postman verification is in progress—do NOT modify any file inside `ui\`, do NOT flip `VITE_USE_MOCKS=true`, and do NOT wire the React Vite dev server into `ContentDesk.AppHost` until **Milestone M8 (Part 2): Live Frontend ↔ Backend Integration Cutover** is explicitly started.
- Inspect `ui\src\**\*.ts` (Zod v4 schemas, `permissions.ts`, API clients, and `mocks/handlers/index.ts`) strictly as a read-only contract reference so backend `/api/v1/*` routes, camelCase DTOs, status codes, and RBAC rules stay aligned 1:1 with the frontend.

---

## PART 1 — FRONTEND ENGINEERING & UX CONTRACTS (LOCKED — DO NOT REGRESS)

### Non-Negotiable Engineering Rules
- **Stack:** React 19 + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitAny: true`) + Vite 8 + Tailwind CSS v4 (`@tailwindcss/vite`) + pnpm + React Router (SPA) + TanStack Query v5 + Zustand v5 + React Hook Form + Zod v4 + TanStack Table + `motion/react` + `@radix-ui/react-*` + Tiptap v3 (sanitized HTML strings) + `lucide-react` + `diff` + `dompurify` + `clsx` + `tailwind-merge` + MSW (`VITE_USE_MOCKS=true`) + Vitest + React Testing Library + Playwright. Lock versions in `pnpm-lock.yaml`.
- **Semantic Tokens Only:** Never use raw hex colors inside `src/features/**`. All colors come from semantic CSS custom properties mapped in `src/design-system/tokens.css` (`:root` Light & `[data-theme="dark"]` Soft Dark).
- **Strict 60:30:10 Color Ratio:**
  - **Light Mode:** canvas `#F0F2F4`, surface/elevated `#FFFFFF`, subtle `#F4F5F7`, hover `#EAECEF`, border `#E6E8EC` / strong `#D0D5DD`, text `#14171A` / `#5B6370` / `#87909E`, active filter chip `#1A1D21` (text `#FFFFFF`), ABB Red `#E0000D` (hover `#C2000B`, brand `#FF000F`, soft wash `#FDECEF` text `#B8000A`).
  - **Soft Dark Mode (NO pure `#000000`, NO glaring `#FFFFFF` body text):** canvas `#131518`, surface `#1B1E23`, elevated `#21252C`, subtle `#23272F`, hover `#2B303A`, border `#2A2F38` / strong `#3A414E`, text `#E6EAF0` / `#9CA4B2` / `#6E7785`, active filter chip `#E6EAF0` (text `#14171A`), ABB Red `#E52B36` (hover `#F2444F`, soft wash `#331A1D` text `#FF8A91`).
  - **4 Pastel KPI Slots:** Mint (`#DCF1EC` / `#0F766E` | dark `#172725` / `#6CE5D5`), Peach (`#FBE5DA` / `#C25632` | dark `#2A1F1C` / `#F7B494`), Butter Cream (`#F9EECA` / `#A16207` | dark `#282317` / `#F5CE6E`), Periwinkle Sky (`#E1E9FB` / `#2B59C3` | dark `#192233` / `#94B9FA`).
  - **Status Dots:** Published `#10B981`, Approved `#3B82F6`, AI Draft `#D97706`, Needs Review `#EA580C`, Rule QA Error `#E0000D` (`#E52B36` dark), Missing/Fallback `#64748B`.
- **Zero Sharp Corners Anywhere:** `24px` modals/login/bottom-sheets, `20px` floating sidebar/KPIs/main cards, `16px` toasts/popovers/diff wells/SVG frames, `14px` nested tiles/banners/preview wells, `12px` inputs/dropdowns/36px icon squircles, `9999px` full-pill CTAs/chips/badges/toggles/progress bars.
- **Typography:** `'Plus Jakarta Sans'` (UI) + `'JetBrains Mono'` (dot-notation Key IDs, `{placeholders}`, Greek/math symbols `π λ Ω Δ`, ISO locale codes, API tokens, SHA-256 hashes). Apply `tabular-nums` to all KPIs, percentages, character counters (`64 / 65`), LQA scores, and timestamps.
- **Icons:** `lucide-react` ONLY, uniform `1.75px` stroke weight (`16px` buttons/inputs/pills, `18px` sidebar nav, `20px` inside 36px rounded KPI/toast icon tiles, `24px` modal headers & empty states).
- **Motion Choreography (`motion/react` + CSS):**
  - Spring Glide: `cubic-bezier(0.22, 1, 0.36, 1)` (`240ms–320ms`) for entrances, sidebar collapse, modals, drawers, Huddle characters.
  - Tactile Snap: `cubic-bezier(0.2, 0, 0, 1)` (`120ms–180ms`) for hovers, pill presses (`scale 0.97`, `90ms`), sliding `2.5px` ABB Red tab underlines (`200ms`), toggles (`180ms`).
  - Staggered page mount (`35ms`), card hover bloom (`translateY(-2px)` + icon squircle `scale(1.06)`), theme cross-fade (`220ms`), rounded skeleton shimmers, and full `@media (prefers-reduced-motion: reduce)` support via `<MotionConfig reducedMotion="user">`.
- **Domain Hard Rules (Never Violate):**
  - 100% internal `@in.abb.com` database authentication (ZERO Google/GitHub/Microsoft SSO buttons).
  - Mandatory `en-US` base + universal automatic `en-US` fallback for StaticText & Images (SVG).
  - Zero AI on Images (SVG Only); manual per-locale `.svg` upload; source-edit overwrite protection.
  - NO AI model/provider dropdown anywhere outside Admin Screen 13.
  - Lean v1 offline exports ONLY: Web `.json`, Excel `.xlsx` (blank targets default), SVG `.zip`.
  - Production Alias Switch, Rollback & Live Hotfix strictly Admin/Manager only + mandatory reason.
  - Every API call uses typed Zod v4 schemas through `src/core/api/httpClient.ts`; MSW intercepts `/api/v1/*` when `VITE_USE_MOCKS=true`. No native `alert()`/`confirm()`, no unstyled scrollbars, no raw `any`.
  - Code hygiene: use descriptive full variable names (avoid single-letter abbreviations) and typed enums/const maps instead of hardcoded strings for roles, permissions, and statuses.

### Canonical Seed Users & Avatars (Use ONLY These 5 Everywhere)
- **Aswin Rajan** (`aswin.rajan@in.abb.com`) — Admin (`AR`)
- **Fyodor Dostoevsky** (`fyodor.dostoevsky@in.abb.com`) — Localization Reviewer (`FD`)
- **John Doe** (`john.doe@in.abb.com`) — Developer (`JD`)
- **William Shakespeare** (`william.shakespeare@in.abb.com`) — Content Editor / Translator (`WS`)
- **Linus Torvalds** (`linus.torvalds@in.abb.com`) — Read-Only Viewer (`LT`)
- Never render legacy placeholder names or initials.

### Global Shell & Top Context Bar Contract (All Roles, Including Admin)
- **Top Context Bar contains ONLY three elements:**
  1. **Left:** Clickable hierarchy Breadcrumbs (used alongside sidebar Projects tree and Environments for context switching).
  2. **Center:** Clean Scoped Search Bar — NO visible `"Ctrl+K"` or `"Cmd+K"` shortcut badge inside the input.
  3. **Right:** Scoped Notification Bell — strictly filtered to assigned projects/role; hide unread counter dot when count is `0`.
- **Forbidden in Top Context Bar:** Never render Project/Env switcher pills (e.g., `"Zelda dev ▾"`), quick review pills (e.g., `"• N to review"`), or duplicate red primary CTA buttons (`"+ New Project"`, `"+ Clone Environment"`, `"+ New Container"`, `"+ Add StaticText"`, `"+ Provision Token"`). Primary CTAs belong strictly once inside each page header.
- **Floating Sidebar:** Fixed-height 3-zone flex column (`shrink-0` top brand header, `flex-1 min-h-0 overflow-y-auto` scrollable middle nav groups, `shrink-0` pinned bottom footer with Active Prod badge, Dark mode toggle, and User Profile/Sign Out). Footer must never clip off-screen on Admin views.
- **Dev Persona Switcher:** Never dock over the bottom-left sidebar footer; keep it cleanly non-overlapping (e.g., compact bottom-right pill or inside user profile menu).

### Strict-Hide RBAC & 3-Layer Defense-in-Depth Rules
- **Strict Hide:** Never render unauthorized nav items, empty sidebar group headers (`DELIVERY`, `ADMINISTRATION`), unauthorized KPI/summary cards, or greyed-out/disabled action buttons (`Set as Active Prod`, `Rollback`, `+ Create / Clone Environment`, etc.). Omit unauthorized controls completely from the DOM.
- **3-Layer Enforcement:** Client route permission guards (`403 Access Denied` view; unauthenticated users redirect to `/login` via outer `RequireAuth`), Command Palette / Global Search RBAC filtering, and API/MSW handler validation returning HTTP `403 Forbidden` for unauthorized reads/mutations.
- **6-Role Matrix:**
  - **Admin:** Full global access across Workspace, Delivery, and Administration.
  - **Manager:** Scoped to assigned Projects; manages Environments (Create/Clone), Containers, Locales/Fallbacks, Project Glossary/TM, Production Alias switching/rollback, and audited Emergency Hotfixes. Blocked from Admin system settings and SQL Backups.
  - **Localization Reviewer:** Scoped non-production (`dev`/`stage`) access to Dashboard, Projects, Environments, Containers, LQA Review Queue, Language Hub, and scoped Activity Audit. No access to Excel Import, Delivery & Exports, API & Webhooks, Production publishing, or Admin pages.
  - **Developer:** Scoped access to Dashboard, Projects, Environments (view), Containers (Create/Duplicate allowed), Excel Import, Language Hub, Delivery & Exports, API & Webhooks, and scoped Activity Audit. CANNOT create/clone Environments, CANNOT trigger Production switches/rollbacks, and has NO access to LQA Review Queue or Admin pages.
  - **Content Editor / Translator:** Scoped to assigned projects, non-prod environments, and assigned locales; Excel roundtrip strictly preserves `en-US` lock and protected symbols. No access to Activity Audit, API & Webhooks, Production publishing, or Admin pages.
  - **Read-Only Viewer:** Strictly read-only across assigned projects (gracefully supports `0`-project empty state). No write CTAs, no Activity Audit, no API & Webhooks, no Excel Import, no LQA Review Queue, and no Admin pages.

### Screen & Modal UX Invariants (Do Not Regress)
- **Dashboard:** No `"Import Excel"` header button for any role; Admin keeps only `"+ Create Project"`. Bottom widgets: ONLY Localization Reviewer sees a single full-width, top-aligned (`justify-start`) `"Waiting on Your LQA Review"` card; Admin, Manager, Developer, Translator, and Viewer have NO bottom cards on Dashboard.
- **Unified Scoped LQA Counts:** Derive Dashboard Pending LQA KPI, sidebar badge, queue card count, and notification alerts from ONE shared scoped selector/query against live LQA records so values always match 1:1.
- **Uniform System Icons:** Auto-assign one uniform icon across all Project cards (`FolderKanban`) and one uniform icon across all Container cards (`Box`). Never add `"Domain Icon"` pickers to Create Project or `"Primary Content Focus"` selectors to Create Container.
- **Environments:** No header `"Rollback Alias"` button and no row-level `"Clone"` button. Use one uniform icon button (`AppTooltip`: `"Open Containers"`) across every row. `"Create / Clone Environment"` modal orders fields as: (1) `"New / Clone Environment Name"`, (2) `"Copy all StaticText translations & localized SVG files"` toggle (default `OFF` for empty creation), (3) conditional `"Source Environment"` dropdown (hidden when `OFF`), (4) `"Notes (optional)"`. Trigger `"Pre-Flight Active Production Switch Gate"` exclusively from Environments row actions with zero prototype simulation buttons.
- **Containers Hub:** No `"Download Bulk Sample .xlsx"` button in header.
- **Language Hub Glossary:** Target languages must use a dynamic searchable multi-select populated from active Master Data / Project locales (with `"Select All Locales"` / `"Clear All"`), adapting inputs cleanly by Rule Type — never hardcoded 2-language inputs.
- **Delivery & File Exports:** Strictly bounded 2-column grid (`min-w-0`, internal scrolling on URL/JSON/cURL — zero viewport overflow), project-synced Container dropdown (never blank), live `200 OK` JSON by default (`ETag 304` as secondary toggle, default `OFF`), and clear 1-line subtitles separating Live REST API from Offline File Exports.
- **API & Webhooks:** No `"Preview Prod Switch Gate"` button in header; single `"+ Provision Token"` CTA; dynamic single `"Target Environment"` dropdown in Provision Token modal (replacing 2-button Scope Type).
- **Audit Diff Inspector:** Sticky header/footer with `shrink-0` body sections so side-by-side Before/After diffs are never vertically clipped, placing Raw Audit Payload (JSON) cleanly below in a bounded scrollable/collapsible block.

---

## PART 2 — BACKEND ARCHITECTURE & ENGINEERING RULES (.NET 10 MODULAR MONOLITH)

### 38-Project Modular Monolith Topology (`D:\Project\ContentDesk CMS\ContentDesk.slnx`)
- **Root Solution Items:**
  - `ContentDesk.slnx` (38 projects exact: 4 Common + 28 Module + 3 Host/Aspire + 3 Test)
  - `Directory.Build.props`: `TargetFramework=net10.0`, `Nullable=enable`, `ImplicitUsings=disable`, `AnalysisLevel=latest-recommended`, `TreatWarningsAsErrors=true`.
  - `Directory.Packages.props`: `ManagePackageVersionsCentrally=true` + `CentralPackageTransitivePinningEnabled=true` (zero inline versions, zero `NU1902`/`NU1903` audit warnings).
- **`src/Common/` (4 projects):**
  - `Modules.Common.Domain` (zero infra/EF/ASP.NET refs: `Result<T>`, `Error`, `Entity`, `AuditableEntity`, `QueryFilterName`, `RoleCode`, `PermissionKey`, `PermissionCatalog`, Guards)
  - `Modules.Common.Application` (custom zero-license CQRS dispatcher `ISender` + ordered `IPipelineBehavior<,>` decorators + `ICurrentUserContext` + `IAsyncJobTracker` + FluentValidation)
  - `Modules.Common.Infrastructure` (`BaseModuleDbContext`, `.NET 10 HybridCache` L1 + Redis L2, Interceptors, `TimeProvider`)
  - `Modules.Common.API` (Minimal API `IEndpoint` auto-discovery, RFC 7807 `ProblemDetails` `CustomResults`, `CorrelationIdMiddleware`, `UserSecurityContextMiddleware`, `SecurityHeadersMiddleware`, `AsyncJobEndpoint`, `OpenApiVersionRewriteMiddleware` 3.0.3, `RemoveJsonPatchContentTypeTransformer`, `BearerSecuritySchemeTransformer`)
- **`src/Modules/` (7 modules × 4 projects = 28: `.Domain`, `.Features`, `.Infrastructure`, `.PublicApi`):**
  1. `IdentityAccess` (`[identity]`) — allowed outbound PublicApi: `ActivityAudit`
  2. `Workspace` (`[workspace]`) — allowed outbound PublicApi: `ContentCatalog`, `LocalizationAi`, `ActivityAudit`
  3. `ContentCatalog` (`[catalog]`) — allowed outbound PublicApi: `Workspace`, `LocalizationAi`, `Delivery`, `ActivityAudit`
  4. `LocalizationAi` (`[ai]`) — allowed outbound PublicApi: `ContentCatalog`, `ActivityAudit`
  5. `Delivery` (`[delivery]`) — allowed outbound PublicApi: `Workspace`, `ContentCatalog`, `ActivityAudit`
  6. `ActivityAudit` (`[audit]`) — **PURE LEAF SINK:** ZERO outbound module references
  7. `SystemOperations` (`[sysops]`) — allowed outbound PublicApi: `ActivityAudit`
- **Host & Aspire (3 projects in `src/`):**
  - `ContentDesk.AppHost` (`.NET Aspire` orchestrating SQL Server 2025 + Redis L2 + `ContentDesk.Host`; launch via `aspire run --project src/ContentDesk.AppHost/ContentDesk.AppHost.csproj`)
  - `ContentDesk.ServiceDefaults` (OpenTelemetry traces/metrics/logs, service discovery, HTTP resilience, `/health/live`, `/health/ready`)
  - `ContentDesk.Host` (composition root wiring 7 `Add<Module>Module()` installers, conditional `AddRedisDistributedCache("redis")`, Dev-only Swagger UI at `https://localhost:55154/swagger`, and `MapApiEndpoints()` under `/api/v1`)
- **`tests/` (3 projects):**
  - `ContentDesk.ArchitectureTests` (`NetArchTest.Rules` + xUnit)
  - `ContentDesk.UnitTests` (xUnit + NSubstitute + Shouldly + deterministic fake `IChatClient`)
  - `ContentDesk.IntegrationTests` (`WebApplicationFactory` + Testcontainers SQL Server 2025 & Redis)

### Strict Architectural & Code Standards (Non-Negotiable)
- **Zero-License Custom CQRS (NO MediatR):** Internal `ISender`, `ICommand<T>`, `IQuery<T>`, `ICommandHandler<,>`, `IQueryHandler<,>`, `IPipelineBehavior<,>` executing in strict order:
  1. `LoggingAndTimingBehavior` (`Stopwatch.GetTimestamp()` + `CorrelationId` + slow-handler telemetry)
  2. `ScopeAuthorizationBehavior` (Layer 1 Role+Overrides `FrozenSet` + Layer 2 `UserAccessScopes` hydrated per request via `HybridCache`)
  3. `ValidationBehavior` (FluentValidation short-circuiting with `Result.Failure(Error.Validation(...))` — zero exception flow)
  4. Sealed vertical-slice handler returning `Result<TResponse>`, mapped in Minimal API `IEndpoint` via `.Match(Results.Ok, CustomResults.Problem)`
- **Strict Module Isolation & Vertical Slices:**
  - Modules may ONLY reference another module's `*.PublicApi` assembly (NEVER `.Domain`, `.Features`, or `.Infrastructure`); ZERO cross-schema EF Core navigation properties.
  - Organize `.Features` by vertical slice (`*Endpoint.cs`, `*Command`/`*Query.cs`, `*Validator.cs`, `*Handler.cs`, `*Contracts.cs`).
  - ZERO MVC Controllers (Minimal API `IEndpoint` only); ZERO generic `ApiResponse<object>` wrappers (explicit strongly-typed Request/Response DTO records only); ALL handlers, validators, and endpoints must be `sealed`.
- **4-Section Alphabetical `GlobalUsings.cs` (`ImplicitUsings=disable`):**
  - Every project contains one `GlobalUsings.cs` sorted alphabetically within 4 strict sections: `// System packages` → `// Microsoft packages` → `// 3rd-party packages` → `// Internal packages`.
- **Modern C# 14 & Secrets Hygiene:**
  - Primary constructors, descriptive full variable names, typed enums/const maps over magic strings, `AsNoTracking()` on reads, `TimeProvider` (never `DateTime.Now`/`UtcNow` directly), `CancellationToken` end-to-end.
  - Secrets strictly in `dotnet user-secrets` locally (NEVER commit passwords, JWT keys, API keys, or HMAC secrets into `appsettings.json`).

### Database, Caching, AI, Integration & Security Constraints
- **SQL Server 2025 (`ContentDeskDb`, compat level `170`):**
  - Enable RCSI, ADR, and SQL Server 2025 Optimized Locking.
  - 7 independent module DbContexts with `modelBuilder.HasDefaultSchema("<schema>")` and isolated migrations tables `__EFMigrationsHistory_<Module>`, applied in dependency order: `identity` → `workspace` → `catalog` → `ai` → `delivery` → `audit` → `sysops`.
  - EF Core 10 Named Query Filters via `QueryFilterName` enum (`SoftDeletion`, `EnvironmentScope`).
  - Case-insensitive uniqueness on `(ContainerId, KeyIdentifier)`; `NVARCHAR(MAX)` for multilingual text & inline sanitized SVG XML (NO Blob Storage or local disk for SVGs so cloning & `.bak` snapshots stay 100% atomic); native SQL Server 2025 `json` columns; `BINARY(32)` for SHA-256 value/token hashes; `CHAR(64)` for hex checksums/audit chains.
  - Transactional `SqlBulkCopy` for Environment/Container cloning; keyset cursor pagination `(OccurredAtUtc DESC, SequenceNumber DESC)` for Audit & StaticText.
- **Caching, Rate Limiting & Async Jobs:**
  - `.NET 10 HybridCache` running **L1 In-Memory (`1m` TTL) + L2 Distributed Redis (`15m` TTL)** via `Aspire.Hosting.Redis` (`17.0.2`) & `Aspire.StackExchange.Redis.DistributedCaching` (`17.0.2`) when `ConnectionStrings:redis` is configured (falls back to L1-only when omitted), `MaximumPayloadBytes = 16 MB`, tag-based `RemoveByTagAsync`, and strictly `System.Text.Json`-serializable L2 cache entries.
  - `System.Threading.Channels` (`Channel<Guid>`) + `BackgroundService` + SQL `[sysops].[BackgroundJobs]` (`SqlAsyncJobTracker`). NO RabbitMQ or SignalR in v1.
  - ASP.NET Core `RateLimiter` policies (`AuthPolicy`, `DeliveryPolicy`, `HeavyOpsPolicy` → RFC 7807 `429`) and security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, HSTS outside Development).
- **Auth Sessions & Security:**
  - Short-lived in-memory JWT (~15 min) + rotating `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` refresh cookie (SHA-256 hashed in `[identity].[RefreshTokens]`) with `FamilyId` reuse kill-switch (`401`) + `Origin` CSRF verification.
  - ASP.NET Core `PasswordHasher` + progressive lockout + `MustChangePassword` forced reset; Admin-assisted one-time temp password reset (no SMTP in v1).
  - Persist ASP.NET Core Data Protection XML key ring in `[sysops].[DataProtectionKeys]`.
  - OpenAPI 3.0.3 rewrite middleware (`3.1`/`3.0.4` → `3.0.3`) + `RemoveJsonPatchContentTypeTransformer` + `BearerSecuritySchemeTransformer` for Azure APIM & Dev-only Swagger UI (`https://localhost:55154/swagger`, disabled in `Staging`/`Production`).
- **AI & Deterministic Rule QA (`[ai]`):**
  - Single Admin-locked provider via `Microsoft.Extensions.AI` (`IChatClient`) + `OllamaSharp` for local dev (NO user model selector).
  - 5-stage deterministic pipeline (StaticText ONLY; ZERO AI on SVGs): (1) Exact SHA-256 TM reuse (`$0`) → (2) Internal ~140-line C# Aho-Corasick hybrid glossary trie (Unicode/Greek boundaries) → (3) `ReadOnlySpan<char>` + `SearchValues<char>` `⟦Tn⟧` masking (HTML, `{placeholders}`, `π/λ/Ω/Δ`, NonTranslatable) → (4) Structured LLM call + 1 automatic repair retry at `Temperature = 0` on token/symbol failure → (5) Deterministic Rule QA (`MaxLengthExceeded` = Warning; Blocking Errors: `MissingProtectedSymbol`, `BrokenPlaceholder`, `HtmlTagMismatch`, `MissingUnmaskMarker`, `ForbiddenGlossaryTerm`) landing in mandatory human LQA Review Queue.
- **Excel, SVG, Delivery, Audit & ZSTD Backups:**
  - `ClosedXML` (MIT) + `CsvHelper` additive Excel roundtrip (`+New`, `Skipped`, `Conflicts`, `DeletedCount = 0`) with `XLDataType.Text` formula-injection guard, `<= 25 MB` + PK magic bytes + zip-bomb guard; `.xlsx` export leaves missing target cells blank by default.
  - SVG uploads: `DtdProcessing.Prohibit`, `XmlResolver = null`, root `<svg>` validation, `HtmlSanitizer`, SHA-256 checksum, zero overwrite of target SVGs on `en-US` edit.
  - Delivery REST API: `?format=detailed|flat` (default `detailed`), automatic `en-US` fallback, `ETag` + `304 Not Modified`, `FixedTimeEquals` SHA-256 Bearer tokens, lock-free `ConcurrentDictionary` hit counter flushed every 30s via `PeriodicTimer`; lean v1 exports ONLY (`.json`, `.xlsx`, SVG `.zip`).
  - Webhooks: replay-resistant `X-ContentDesk-Signature` (`t={ts},v1={hmac}`), HTTPS + Admin host allowlist + pre-dispatch DNS SSRF block (loopback/`169.254.169.254`/private ranges) + `AllowAutoRedirect = false`.
  - ActivityAudit: serial SHA-256 hash chain (genesis = `64 × '0'`, canonical sorted-key JSON), automatic secret redaction, mandatory reason on hotfixes/alias switches/rollbacks/soft-deletes/restores, strict scope isolation.
  - SQL Backups: Admin-only ZSTD (`LEVEL = LOW`) `.bak` with `FORMAT, INIT` on shared `/var/backups/contentdesk` volume, `sp_getapplock` multi-replica scheduler lock, filename regex `^[A-Za-z0-9_-]{1,80}\.bak$` + `Path.GetFullPath` prefix verification.

### Frontend-to-Backend Delta Alignment (Enforced Across All Modules)
- **Dev-Only Seed Users (`IHostEnvironment.IsDevelopment()`):** Seed ONLY the 5 canonical personas (`AR`, `FD`, `JD`, `WS`, `LT`) matching `ui/src/mocks/db.ts`.
- **Updated Role Boundaries:**
  - Developer: retains `Container.Create`, `Excel.Import`, Delivery, API & Webhooks, scoped `Audit.View`; REVOKED `Environment.Create` / `Environment.Clone` (`403`) and `Lqa.Review` (`403`).
  - Localization Reviewer: scoped strictly to non-production review environments (`dev`/`stage`); REVOKED `Excel.Import`, Delivery, and API & Webhooks (`403`).
- **Empty vs. Clone Environment:** Support both empty creation (`copyContent = false`, `sourceEnvironmentId = null` → `0` keys, `0` SVGs) and async `SqlBulkCopy` cloning (`copyContent = true`).
- **Simplified Create Payloads:** Omit `domainIcon` from Create Project and omit `primaryContentFocus` from Create Container.
- **Dynamic Multi-Locale Glossary:** `ApprovedTranslations` native `json` accepts dynamic `Record<string, string>` across any/all active Master Data or Project locales, adapted by `RuleType`.
- **API Token Scope Selector:** Support single Target Environment selection (`ProductionAlias` or any accessible explicit `environmentId` for the project).
- **Unified Scoped LQA Counts:** Compute Dashboard Pending LQA KPI, LQA queue badge, and review notifications from ONE shared scoped query (`ILqaSummaryProvider`) so counts always match 1:1.
