namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class DeliveryEndpointService
{
    public async Task<Result<OfflineExportFileResult>> ExportJsonAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        string? locale,
        bool applyFallback,
        bool includeAiDrafts,
        CancellationToken cancellationToken = default)
    {
        var scope = await ResolveExportScopeAsync(projectId, environmentId, containerId, cancellationToken);
        if (scope.IsFailure) return Result.Failure<OfflineExportFileResult>(scope.Error);

        var (_, env, container) = scope.Value;
        var allowDrafts = includeAiDrafts && !env.IsActiveProduction;
        var targetLocale = string.IsNullOrWhiteSpace(locale) ? "en-US" : locale.Trim();
        var snapshot = await GetCachedSnapshotAsync(projectId, environmentId, containerId, cancellationToken);

        using var ms = new MemoryStream();
        using (var writer = new Utf8JsonWriter(ms, new JsonWriterOptions { Indented = true }))
        {
            writer.WriteStartObject();
            foreach (var key in snapshot.StaticTexts)
            {
                var enUs = key.Values.FirstOrDefault(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase))?.ValueText ?? string.Empty;
                if (string.Equals(targetLocale, "en-US", StringComparison.OrdinalIgnoreCase))
                {
                    writer.WriteString(key.KeyIdentifier, enUs);
                    continue;
                }

                var entry = key.Values.FirstOrDefault(v => string.Equals(v.LocaleCode, targetLocale, StringComparison.OrdinalIgnoreCase));
                var usable = entry is not null && !string.IsNullOrWhiteSpace(entry.ValueText) &&
                             !string.Equals(entry.Status, "Missing", StringComparison.OrdinalIgnoreCase) &&
                             (allowDrafts || !string.Equals(entry.Status, "AiDraft", StringComparison.OrdinalIgnoreCase));

                if (usable)
                {
                    writer.WriteString(key.KeyIdentifier, entry!.ValueText);
                }
                else if (applyFallback)
                {
                    writer.WriteString(key.KeyIdentifier, enUs);
                }
            }
            writer.WriteEndObject();
        }

        return Result.Success(new OfflineExportFileResult(
            ms.ToArray(), "application/json; charset=utf-8", $"{container.Slug}_{targetLocale}.json"));
    }

    public async Task<Result<OfflineExportFileResult>> ExportSvgsZipAsync(
        Guid projectId,
        Guid environmentId,
        Guid containerId,
        CancellationToken cancellationToken = default)
    {
        var scope = await ResolveExportScopeAsync(projectId, environmentId, containerId, cancellationToken);
        if (scope.IsFailure) return Result.Failure<OfflineExportFileResult>(scope.Error);

        var (_, _, container) = scope.Value;
        var snapshot = await GetCachedSnapshotAsync(projectId, environmentId, containerId, cancellationToken);

        using var ms = new MemoryStream();
        using (var archive = new ZipArchive(ms, ZipArchiveMode.Create, leaveOpen: true))
        {
            var manifestAssets = new List<object>(snapshot.Svgs.Count);
            foreach (var svg in snapshot.Svgs)
            {
                foreach (var variant in svg.Variants)
                {
                    var entry = archive.CreateEntry($"{variant.LocaleCode}/{svg.KeyIdentifier}.svg", CompressionLevel.Optimal);
                    await using var writer = new StreamWriter(entry.Open(), new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
                    await writer.WriteAsync(variant.SanitizedSvgXml);
                }

                manifestAssets.Add(new
                {
                    keyPath = svg.KeyIdentifier,
                    variants = svg.Variants.Select(v => new { locale = v.LocaleCode, sha256 = v.Sha256Checksum, byteSize = v.ByteSize })
                });
            }

            var manifestEntry = archive.CreateEntry("manifest.json", CompressionLevel.Optimal);
            await using var manifestStream = manifestEntry.Open();
            await JsonSerializer.SerializeAsync(manifestStream, new
            {
                container = container.Slug,
                generatedAtUtc = timeProvider.GetUtcNow(),
                format = "svg-only",
                assets = manifestAssets
            }, JsonOptions, cancellationToken);
        }

        return Result.Success(new OfflineExportFileResult(
            ms.ToArray(), "application/zip", $"{container.Slug}_svg_bundle.zip"));
    }

    private async Task<Result<(ProjectInfoDto Project, EnvironmentInfoDto Env, ContainerInfoDto Container)>> ResolveExportScopeAsync(
        Guid projectId, Guid environmentId, Guid containerId, CancellationToken cancellationToken)
    {
        var project = await workspacePublicApi.GetProjectByIdAsync(projectId, cancellationToken);
        var env = await workspacePublicApi.GetEnvironmentByIdAsync(environmentId, cancellationToken);
        var container = await workspacePublicApi.GetContainerByIdAsync(containerId, cancellationToken);

        if (project is null || env is null || env.ProjectId != projectId ||
            container is null || container.ProjectId != projectId || container.EnvironmentId != environmentId)
        {
            return Result.Failure<(ProjectInfoDto, EnvironmentInfoDto, ContainerInfoDto)>(
                Error.NotFound("Delivery.ExportScopeNotFound", "Project, environment, or container was not found."));
        }

        return Result.Success((project, env, container));
    }
}
