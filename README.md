# ContentDesk CMS

**Unified Internal Headless CMS & AI-Orchestrated Localization Hub (`@in.abb.com`)**

ContentDesk CMS unifies multilingual `StaticText` authoring, sanitized inline `Images (SVG Only)` custody, deterministic engineering symbol protection (`π, λ, Ω, Δ, {placeholders}`), mandatory human LQA governance, idempotent Excel roundtrips, zero-downtime Active Production alias switching, Strict-Hide Two-Layer RBAC, SHA-256 hash-chained audit logging, and SQL Server 2025 ZSTD backups in a single internal corporate platform.

---

## Architecture Overview

| Layer | Stack & Design |
| :--- | :--- |
| **Frontend (`ui/`)** | React 19, TypeScript (strict), Vite 8, Tailwind CSS v4 (`Soft Industrial Clarity v2` — Light & Soft Dark), pnpm, TanStack Query v5, Zustand v5, Zod v4, Tiptap v3, MSW, Vitest, Playwright |
| **Backend (`src/`)** | 38-Project `.NET 10` Modular Monolith (`ContentDesk.slnx`), Central Package Management (`Directory.Packages.props`), Custom Zero-License CQRS (`ISender`), Minimal APIs, Dev-only Swagger UI (`/swagger` + OpenAPI `3.0.3`), `.NET 10 HybridCache` (L1 In-Memory + Redis L2), `.NET Aspire` |
| **Database** | SQL Server 2025 (`ContentDeskDb`, compat level `170`) across 7 isolated module schemas (`[identity]`, `[workspace]`, `[catalog]`, `[ai]`, `[delivery]`, `[audit]`, `[sysops]`) |
| **AI & Quality** | Admin-locked single provider (`Microsoft.Extensions.AI` + `OllamaSharp` local dev), 5-stage pipeline (Exact TM → Internal Aho-Corasick → `⟦Tn⟧` masking → Structured LLM + 1 retry @ `Temp=0` → Deterministic Rule QA) |
| **Integrations** | `ClosedXML` (MIT) additive `.xlsx` roundtrip (`DeletedCount = 0`), Live Alias Delivery REST API (`?format=detailed|flat`, `ETag 304`, automatic `en-US` fallback), `.json` / `.xlsx` / SVG `.zip` exports, replay-resistant HMAC-SHA256 webhooks |
| **Security & Ops** | Internal `@in.abb.com` DB auth (zero external SSO), short-lived in-memory JWT + rotating `HttpOnly; Secure; SameSite=Strict` refresh cookie (`FamilyId` reuse kill-switch), Strict-Hide 2-layer RBAC, SHA-256 audit chain, SQL Data Protection key ring, ZSTD `.bak` backups + `sp_getapplock` |

---

## Repository Structure

```text
ContentDesk CMS/
├── ContentDesk.slnx             # 38-project .NET 10 Modular Monolith solution
├── Directory.Build.props       # net10.0, Nullable=enable, ImplicitUsings=disable, TreatWarningsAsErrors=true
├── Directory.Packages.props    # Central Package Management (CPM) + transitive pinning
├── README.md                   # Project overview, quick start & documentation index
├── DESIGN.md                   # Soft Industrial Clarity v2 UI/UX design tokens & contract
├── AGENTS.md                   # Full-stack engineering & architecture guardrails
├── BACKEND_SETUP.md            # Local user-secrets, Aspire/Host launch & dev personas
├── docs/                       # Phase 1–4 Word (.docx) specs & interactive HTML architecture explorers
├── postman/                    # 12-folder, 117-request Postman Collection, Environment & fixtures
├── src/
│   ├── Common/                 # 4 Common kernel projects (Domain, Application, Infrastructure, API)
│   ├── Modules/                # 7 Business Modules × 4 (.Domain, .Features, .Infrastructure, .PublicApi)
│   ├── ContentDesk.AppHost/    # .NET Aspire orchestrator (SQL Server 2025 + Redis + ContentDesk.Host)
│   ├── ContentDesk.Host/       # Minimal API composition root (Dev Swagger UI at /swagger)
│   └── ContentDesk.ServiceDefaults/
├── tests/
│   ├── ContentDesk.ArchitectureTests/  # NetArchTest boundary & convention enforcement (8 tests)
│   ├── ContentDesk.UnitTests/          # xUnit + NSubstitute + Shouldly + fake IChatClient (61 tests)
│   └── ContentDesk.IntegrationTests/   # WebApplicationFactory + Testcontainers SQL Server 2025 & Redis (25 tests)
└── ui/                         # React 19 + TypeScript + Vite 8 + Tailwind v4 SPA (109 Vitest tests)
```

---

## Quick Start

### 1. Backend (`.NET 10` + SQL Server 2025)
Configure local `dotnet user-secrets` using [`BACKEND_SETUP.md`](./BACKEND_SETUP.md), then build, test, and run:

```powershell
# Restore, build (0 errors / 0 warnings), and run all backend test suites
dotnet restore ContentDesk.slnx
dotnet build ContentDesk.slnx --no-restore
dotnet test tests/ContentDesk.ArchitectureTests --no-build
dotnet test tests/ContentDesk.UnitTests --no-build
dotnet test tests/ContentDesk.IntegrationTests --no-build   # requires Docker Desktop

# Launch via .NET Aspire (SQL Server 2025 + Redis L2 + ContentDesk.Host + Dev Swagger UI at https://localhost:55154/swagger)
aspire run --project src/ContentDesk.AppHost/ContentDesk.AppHost.csproj
```

### 2. Standalone Backend API Verification (Postman)
Import `postman/ContentDesk_CMS.postman_collection.json` and `postman/ContentDesk_CMS.local.postman_environment.json` into Postman, set Postman's Working Directory to the repository root, and follow [`postman/POSTMAN_GUIDE.md`](./postman/POSTMAN_GUIDE.md).

### 3. Frontend (React 19 + Vite 8 + MSW)
```powershell
cd ui
pnpm install
pnpm dev      # runs standalone with MSW (VITE_USE_MOCKS=true)
pnpm test     # Vitest + React Testing Library suite (109 tests)
pnpm build
```

---

## Documentation Index

- **[`DESIGN.md`](./DESIGN.md)** — Soft Industrial Clarity (v2) YAML tokens, Light/Soft Dark color matrix, 3-zone floating shell, and UI component rules.
- **[`AGENTS.md`](./AGENTS.md)** — Locked frontend UX, Strict-Hide RBAC, and `.NET 10` modular monolith architecture guardrails.
- **[`BACKEND_SETUP.md`](./BACKEND_SETUP.md)** — Local `dotnet user-secrets`, 5 canonical dev personas, backup volume & rate-limit settings, and Aspire/Host run commands.
- **[`postman/POSTMAN_GUIDE.md`](./postman/POSTMAN_GUIDE.md)** — Automated token scripts, persona switching, and Collection Runner guide for all 117 API requests.
- **`docs/ContentDesk_CMS_Phase1_Master_Planning_Document_v2.docx`** — Business scope, Strict-Hide RBAC, domain rules, 16-screen blueprint, and UI/UX tokens.
- **`docs/ContentDesk_CMS_Phase2_Prototyping_Playbook_v2.docx`** — 21-frame Google Stitch playbook, swimlanes, wiring prompts, and walkthrough scripts ([Prototype](https://stitch.google.com/projects/10381123861661825366)).
- **`docs/ContentDesk_CMS_Phase3_Technical_Planning_Document_v2.docx`** — Full-stack architecture, SQL Server 2025 schema blueprint, 5-stage AI pipeline, security hardening, and Azure DevOps CI/CD.
- **`docs/ContentDesk_CMS_Phase4_HLD_and_LLD_Document_v2.docx`** — Unified High-Level Design (ADRs, topology, runtime flows) and Low-Level Design (CQRS, DDL, `/api/v1` catalog, algorithms, frontend state).
- **`docs/ContentDesk_CMS_Phase4_Overall_System_Architecture_Explorer_v1.html`** & **`docs/ContentDesk_CMS_Phase4_Modules_Architecture_Explorer_v1.html`** — Interactive pictorial architecture explorers (Light/Soft Dark, SVG & 4K PNG export).
