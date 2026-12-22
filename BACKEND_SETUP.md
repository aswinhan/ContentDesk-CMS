# ContentDesk CMS — Backend Setup, User Secrets & Standalone Testing

This repository uses **.NET 10**, **.NET Aspire**, **SQL Server 2025**, and **Central Package Management** (`Directory.Packages.props`).  
Local secrets are stored strictly via `dotnet user-secrets` and are never committed to `appsettings.json`.

---

## Prerequisites
- **.NET 10 SDK** (or newer compatible SDK) + **.NET Aspire CLI** (`aspire`)
- **Docker Desktop** (for `.NET Aspire` SQL Server 2025 & Redis containers and `ContentDesk.IntegrationTests` Testcontainers)
- **Postman** (optional, for running the 12-folder / 117-request standalone backend verification suite)
- **Ollama** (optional, for local zero-cost AI provider calls in `LocalizationAi` during development)

---

## Configure Local User Secrets

Run the following commands from `D:\Project\ContentDesk CMS`:

### 1. `ContentDesk.AppHost`
```powershell
dotnet user-secrets set "Parameters:sql-password" "<YourStrong!SqlPassword123>" --project "src/ContentDesk.AppHost/ContentDesk.AppHost.csproj"
```

### 2. `ContentDesk.Host`
```powershell
dotnet user-secrets set "ConnectionStrings:ContentDeskDb" "Server=localhost,1433;Database=ContentDeskDb;User Id=sa;Password=<YourStrong!SqlPassword123>;TrustServerCertificate=True;" --project "src/ContentDesk.Host/ContentDesk.Host.csproj"
dotnet user-secrets set "Jwt:SigningKey" "<Generate-A-Strong-32+-Char-Random-Signing-Key>" --project "src/ContentDesk.Host/ContentDesk.Host.csproj"
dotnet user-secrets set "Jwt:Issuer" "ContentDesk.Identity" --project "src/ContentDesk.Host/ContentDesk.Host.csproj"
dotnet user-secrets set "Jwt:Audience" "ContentDesk.Api" --project "src/ContentDesk.Host/ContentDesk.Host.csproj"
dotnet user-secrets set "Jwt:AllowedOrigins:0" "http://localhost:5173" --project "src/ContentDesk.Host/ContentDesk.Host.csproj"
dotnet user-secrets set "DevSeed:DefaultPassword" "<Local-Dev-Seed-Password>" --project "src/ContentDesk.Host/ContentDesk.Host.csproj"
```

---

## Startup Migrations & Development Seed Personas (`IHostEnvironment.IsDevelopment()` Only)

On startup, `ContentDesk.Host` applies EF Core migrations across **all 7 isolated module schemas** in exact dependency order:

```text
identity → workspace → catalog → ai → delivery → audit → sysops
```

It enables SQL Server 2025 RCSI, ADR, and Optimized Locking, seeds the 6 roles, 22 permission definitions, `@in.abb.com` allowed domain, `en-US` mandatory base + default locales, and singleton `[sysops].[DatabaseBackupSchedules]` row (`Daily @ 02:00 AM IST`, `RetentionCount = 7`, `ZSTD`).

When running in `Development`, the seeder idempotently populates sample projects (`Zelda`, `GoSelect`, `Servo`) and the **5 canonical personas** matching `ui/src/mocks/db.ts` (default fallback password when `DevSeed:DefaultPassword` is omitted in dev: `ABB@ContentDesk2026`):

| Name | Email | Role | Initials | Scope / Notes |
| :--- | :--- | :--- | :--- | :--- |
| Aswin Rajan | `aswin.rajan@in.abb.com` | Admin (`role-admin`) | `AR` | Global access across Zelda, GoSelect, Servo & System Admin |
| Fyodor Dostoevsky | `fyodor.dostoevsky@in.abb.com` | Localization Reviewer (`role-reviewer`) | `FD` | Scoped strictly to non-prod `dev`/`stage` |
| John Doe | `john.doe@in.abb.com` | Developer (`role-dev`) | `JD` | Scoped to `Zelda:dev` & `GoSelect:dev,stage` |
| William Shakespeare | `william.shakespeare@in.abb.com` | Content Editor (`role-editor`) | `WS` | Non-prod assigned locales (`MustChangePassword = true`) |
| Linus Torvalds | `linus.torvalds@in.abb.com` | Read-Only Viewer (`role-viewer`) | `LT` | `0` assigned projects by default |

---

## SystemOperations Backup Directory & Rate Limiting (`SysOps` & `RateLimiting`)

Configure backup storage and rate-limiting overrides via `appsettings.json`, environment variables, or `dotnet user-secrets`:

```powershell
# Shared volume path visible to ContentDesk.Host (defaults to /var/backups/contentdesk on Linux or %TEMP%\ContentDesk\backups on Windows)
dotnet user-secrets set "SysOps:BackupDirectory" "/var/backups/contentdesk" --project "src/ContentDesk.Host/ContentDesk.Host.csproj"

# Optional when SQL Server runs inside a Linux container with a separate mount path (e.g., /var/opt/mssql/backup)
dotnet user-secrets set "SysOps:SqlServerBackupDirectory" "/var/opt/mssql/backup" --project "src/ContentDesk.Host/ContentDesk.Host.csproj"
```

Rate-limit policies (`AuthPolicy`, `DeliveryPolicy`, `HeavyOpsPolicy`) can be tuned in `appsettings.json` under `RateLimiting:Auth`, `RateLimiting:Delivery`, and `RateLimiting:HeavyOps` (`PermitLimit`, `WindowSeconds`).

---

## Running Standalone or with .NET Aspire

```powershell
# Option 1: .NET Aspire AppHost (starts SQL Server 2025 + Redis L2 containers + ContentDesk.Host)
aspire run --project src/ContentDesk.AppHost/ContentDesk.AppHost.csproj

# Option 2: Standalone ContentDesk.Host (https://localhost:55154/swagger in Development; requires ContentDeskDb in user-secrets, optional ConnectionStrings:redis for L2)
dotnet run --project "src/ContentDesk.Host/ContentDesk.Host.csproj"
```

### Development-Only Swagger UI & OpenAPI `3.0.3`
- When `ASPNETCORE_ENVIRONMENT=Development`, Swagger UI is hosted at **`https://localhost:55154/swagger`** backed by **`/openapi/v1.json`** (OpenAPI `3.0.3` with `Bearer` JWT / `cd_live_*` token Authorize support).
- Outside `Development` (`Staging`/`Production`), `/swagger` is not registered and returns `404 Not Found`.

### HybridCache (L1 In-Memory + Redis L2)
- `ContentDesk.AppHost` orchestrates Redis (`Aspire.Hosting.Redis 17.0.2`) and injects `ConnectionStrings:redis` into `ContentDesk.Host` (`Aspire.StackExchange.Redis.DistributedCaching 17.0.2`).
- `Modules.Common.Infrastructure` configures `.NET 10 HybridCache` with `16 MB` max payload, `1m` L1 `LocalCacheExpiration` (bounded multi-replica staleness), and `15m` L2 `Expiration`.
- Standalone runs without `ConnectionStrings:redis` automatically boot cleanly in **L1 Only** mode and log `HybridCache Mode: L1 Only` (vs `L1 + Redis L2` when Redis is configured).

---

## Build, Automated Tests & Standalone Postman Suite

### 1. Build & Automated Test Suites
```powershell
dotnet restore ContentDesk.slnx
dotnet build ContentDesk.slnx --no-restore
dotnet test tests/ContentDesk.ArchitectureTests --no-build
dotnet test tests/ContentDesk.UnitTests --no-build
dotnet test tests/ContentDesk.IntegrationTests --no-build
```

### 2. Standalone Postman Verification (12 Folders · 117 Requests)
1. Disable **Settings → General → SSL certificate verification** in Postman for local `https://localhost` testing.
2. Set **Settings → General → Working directory** to `D:\Project\ContentDesk CMS` so `postman/fixtures/*` attach automatically.
3. Import `postman/ContentDesk_CMS.postman_collection.json` and `postman/ContentDesk_CMS.local.postman_environment.json`, select the **ContentDesk CMS — Local (.NET 10)** environment, and see [`postman/POSTMAN_GUIDE.md`](./postman/POSTMAN_GUIDE.md) before running Collection Runner (uncheck the destructive database restore request in Folder `10` during full sequential sweeps).
