# ContentDesk CMS — Postman API Testing Guide

This directory contains a complete, ready-to-run **Postman Collection (v2.1.0)**, **Local Environment**, and **multipart test fixtures** aligned 1:1 with the `.NET 10` ContentDesk CMS backend (`ContentDesk.Host`).

## Files Included
- `ContentDesk_CMS.postman_collection.json` — 12 ordered folders (`00` through `11`) covering Health/OpenAPI, Auth & Personas, Workspace, StaticText & Live Hotfix, SVG Assets, Additive Excel Roundtrip, LocalizationAi & LQA, Delivery & Webhooks, Admin RBAC/Master Data, Activity Audit & SHA-256 Chain, SysOps ZSTD Backups, and Negative RBAC/Security tests.
- `ContentDesk_CMS.local.postman_environment.json` — Pre-populated local environment targeting `https://localhost:55154` and seeded Zelda IDs.
- `fixtures/`:
  - `wiring_en_us.svg` — Clean valid `<svg>` base schematic.
  - `wiring_de_de.svg` — Clean localized German `<svg>` schematic.
  - `unsafe_xxe.svg` — Malicious `<!DOCTYPE ... <!ENTITY ...>>` + `<script>` payload for XXE/XSS negative testing.
  - `static_text_roundtrip.csv` — Additive CSV (`Key,en_US,de_DE,fr_FR`) with 1 new key (`λ = 2π · {inertia}`) and 1 modified seeded key (`wizard.header.primary_cta`).

---

## 1. Start the Backend (`ContentDesk.Host` or .NET Aspire)

Ensure local user secrets are configured as documented in `BACKEND_SETUP.md`.  
If you want `/api/v1/auth/refresh` to accept `Origin: http://localhost:5173` (matching `{{allowedOrigin}}`), also allow that origin in `Jwt:AllowedOrigins`:

```powershell
dotnet user-secrets set "Jwt:AllowedOrigins:0" "http://localhost:5173" --project "src/ContentDesk.Host/ContentDesk.Host.csproj"
```

*(Alternatively, set `allowedOrigin` in the Postman environment to `https://localhost:55154` when running `ContentDesk.Host` standalone without a Vite frontend origin configured.)*

Start the backend using either option:

```powershell
# Option 1: .NET Aspire AppHost (starts SQL Server 2025 container + ContentDesk.Host)
dotnet run --project "src/ContentDesk.AppHost/ContentDesk.AppHost.csproj"

# Option 2: Standalone ContentDesk.Host (uses ConnectionStrings:ContentDeskDb from user-secrets)
dotnet run --project "src/ContentDesk.Host/ContentDesk.Host.csproj"
```

> **Note:** When running via `ContentDesk.AppHost`, check the Aspire Dashboard for the assigned `ContentDesk.Host` HTTPS URL if it differs from `https://localhost:55154`, and update `baseUrl` in the Postman environment accordingly.

---

## 2. Configure Postman (SSL & Working Directory)

1. **Disable SSL Certificate Verification for `localhost`:**
   - Open Postman **Settings → General → SSL certificate verification** and toggle it **OFF** (required for ASP.NET Core local HTTPS development certificates).
2. **Set Postman Working Directory (for Multipart Fixtures):**
   - Open Postman **Settings → General → Working directory** and set it to `D:\Project\ContentDesk CMS` (so relative paths `postman/fixtures/...` resolve automatically), **or** re-attach the files from `D:\Project\ContentDesk CMS\postman\fixtures\` if prompted.

---

## 3. Import Collection & Environment

1. In Postman, click **Import**.
2. Drag and drop both:
   - `postman/ContentDesk_CMS.postman_collection.json`
   - `postman/ContentDesk_CMS.local.postman_environment.json`
3. Select **ContentDesk CMS — Local (.NET 10)** from the environment dropdown in the top-right corner.

---

## 4. How Automatic Auth & Persona Switching Works

- **Collection Pre-request Script:**
  - Automatically injects `X-Correlation-Id: {{$guid}}` on every request.
  - Automatically decodes `{{accessToken}}` JWT `exp`. If missing or within 60 seconds of expiry, it silently signs in against `POST {{baseUrl}}/api/v1/auth/signin` using `{{activeEmail}}` and `{{activePassword}}` (defaulting to Admin `aswin.rajan@in.abb.com` / `ABB@ContentDesk2026`).
  - Anonymous auth endpoints, Delivery API token requests, and unauthenticated negative tests opt out automatically.
- **Switching Personas Manually:**
  - Open **`01 - Auth & Personas (Quick Switch)`** and run any of the 5 `Login — ...` requests (`Admin`, `Reviewer`, `Developer`, `Translator`, `Viewer`).
  - Each request updates `activeEmail`, `activePassword`, `accessToken`, `activeUserId`, and `activeRole` in the active environment.
  - Note: Seeded Translator **William Shakespeare** (`william.shakespeare@in.abb.com`) has `mustChangePassword: true` by design (`M5IdentitySeeder.Dev.cs`).

---

## 5. Running the Full End-to-End Suite (Collection Runner)

1. Click **`ContentDesk CMS (.NET 10 Modular Monolith)` → Run**.
2. Keep the default folder order (`00` → `11`).
3. **Optional before running Folder `10`:**
   - Request `POST /api/v1/admin/backups/restore` contains a valid destructive restore payload (`confirmText: "RESTORE"`). Uncheck it if you do not want SQL Server to run `RESTORE DATABASE ContentDeskDb WITH REPLACE` mid-run (note: restoring rolls back `ContentDeskDb` to before `{{backupId}}` was inserted, which would cause the subsequent `DELETE /api/v1/admin/backups/{{backupId}}` step to return `404 SysOps.BackupNotFound`). Keep `restore` unchecked for clean sequential sweeps.
   - When running via `ContentDesk.AppHost`, the AppHost automatically bind-mounts `%TEMP%\ContentDesk\backups` (or `SysOps:BackupDirectory`) to `/var/opt/mssql/backup` in the SQL Server 2025 container so `.bak` creation and `GET .../download` work end-to-end. If running `ContentDesk.Host` standalone on Windows against a Docker SQL Server without a shared bind-mount, `GET .../download` returns `404 SysOps.BackupFileMissing` while `DELETE` still cleans up the metadata row (`204 No Content`).
4. **Notes on Specific Local Tests:**
   - `POST /api/v1/admin/ai-provider/test` checks `http://localhost:11434` (Ollama Local); it accepts `200` (Ollama running) or `500` (`LocalizationAi.ProviderConnectionFailed` when Ollama is offline).
   - `PUT /api/v1/api-webhooks/webhook` (SSRF negative test with `https://169.254.169.254/latest/meta-data`) asserts `Webhook.SsrfBlocked` (`403 Forbidden` / `400 Bad Request` per `WebhookSsrfGuard`).
   - At the end of Folder `11`, the final cleanup step automatically re-authenticates as **Admin** (`aswin.rajan@in.abb.com`) so your environment finishes cleanly on Admin.
