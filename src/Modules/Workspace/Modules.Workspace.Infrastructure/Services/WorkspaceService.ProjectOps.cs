namespace Modules.Workspace.Infrastructure.Services;

internal sealed partial class WorkspaceService
{
    public async Task<Result<DuplicateProjectResultDto>> DuplicateProjectAsync(
        Guid sourceProjectId,
        string name,
        string description,
        bool includeEnvironments,
        CancellationToken cancellationToken = default)
    {
        var source = await dbContext.Projects
            .AsNoTracking()
            .FirstOrDefaultAsync(project => project.Id == sourceProjectId, cancellationToken);

        if (source is null)
        {
            return Result.Failure<DuplicateProjectResultDto>(
                Error.NotFound("Workspace.ProjectNotFound", "Source project was not found."));
        }

        var trimmedName = string.IsNullOrWhiteSpace(name) ? $"{source.Name} Copy" : name.Trim();
        var slug = SlugHelper.NormalizeSlug(trimmedName);
        var exists = await dbContext.Projects
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .AnyAsync(project => project.Name == trimmedName || project.Slug == slug, cancellationToken);

        if (exists)
        {
            return Result.Failure<DuplicateProjectResultDto>(
                Error.Conflict("Workspace.DuplicateProject", $"A project named '{trimmedName}' already exists."));
        }

        var newProjectId = Guid.NewGuid();
        var newProject = Project.Create(newProjectId, trimmedName, string.IsNullOrWhiteSpace(description) ? source.Description : description, source.LocaleCount);

        var sourceEnvs = await dbContext.ProjectEnvironments
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(env => env.ProjectId == source.Id)
            .OrderBy(env => env.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        var sourceContainers = await dbContext.Containers
            .IgnoreQueryFilters([nameof(QueryFilterName.EnvironmentScope)])
            .AsNoTracking()
            .Where(ctr => ctr.ProjectId == source.Id)
            .ToListAsync(cancellationToken);

        var envMap = new Dictionary<Guid, Guid>();
        var containerIdMap = new Dictionary<Guid, Guid>();
        if (includeEnvironments && sourceEnvs.Count > 0)
        {
            foreach (var srcEnv in sourceEnvs)
            {
                var newEnvId = Guid.NewGuid();
                envMap[srcEnv.Id] = newEnvId;
                var newEnv = ProjectEnvironment.Create(
                    newEnvId, newProjectId, srcEnv.Name, srcEnv.EnvironmentKind, srcEnv.Id, $"Cloned from {source.Name}");
                dbContext.ProjectEnvironments.Add(newEnv);
                if (source.ActiveProductionEnvironmentId == srcEnv.Id)
                {
                    newProject.SetActiveProductionEnvironment(newEnvId);
                }
            }

            foreach (var srcCtr in sourceContainers)
            {
                if (envMap.TryGetValue(srcCtr.EnvironmentId, out var targetEnvId))
                {
                    var newContainerId = Guid.NewGuid();
                    containerIdMap[srcCtr.Id] = newContainerId;
                    dbContext.Containers.Add(Container.Create(
                        newContainerId, newProjectId, targetEnvId, srcCtr.Name, srcCtr.Description));
                }
            }
        }
        else
        {
            var devEnv = ProjectEnvironment.Create(Guid.NewGuid(), newProjectId, "dev", EnvironmentKind.Dev, null, "Base");
            var prodEnv = ProjectEnvironment.Create(Guid.NewGuid(), newProjectId, "prod-v1", EnvironmentKind.ProductionVersion, devEnv.Id, "Initial Release");
            newProject.SetActiveProductionEnvironment(prodEnv.Id);
            dbContext.ProjectEnvironments.AddRange(devEnv, prodEnv);
        }

        dbContext.Projects.Add(newProject);
        await dbContext.SaveChangesAsync(cancellationToken);

        if (includeEnvironments && envMap.Count > 0 && containerIdMap.Count > 0)
        {
            await contentCatalogCloner.CloneProjectContentAsync(
                source.Id, newProjectId, envMap, containerIdMap, cancellationToken);
        }

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, newProject.Id, newProject.Name, newProject.ActiveProductionEnvironmentId, "prod-v1", null,
                "PROJECT_DUPLICATE", $"project.{newProject.Slug}", source.Name, newProject.Name,
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(new DuplicateProjectResultDto($"job-dup-{Guid.NewGuid():N}", newProject.Id.ToString("D")));
    }

    public async Task<DashboardSummaryDto> GetDashboardSummaryAsync(CancellationToken cancellationToken = default)
    {
        var activeLocalesCount = await dbContext.SupportedLocales.AsNoTracking().CountAsync(l => l.IsActive, cancellationToken);
        var recent = currentUserContext.HasPermission(PermissionKey.AuditView)
            ? await auditApi.GetRecentScopedAsync(3, cancellationToken)
            : [];

        var preview = recent.Select(item => new DashboardAuditPreviewDto(
            item.EventId.ToString("D"),
            item.OccurredAtUtc.ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            item.ActorName,
            item.ActorEmail,
            item.ActionType,
            item.ProjectId?.ToString("D") ?? string.Empty,
            item.EnvironmentName ?? "Platform",
            item.TargetKey,
            item.BeforeValue,
            item.AfterValue,
            item.CurrentHash,
            item.MandatoryReason)).ToArray();

        IReadOnlyList<DashboardLqaPreviewDto> lqaQueue = [];
        var ruleQaFlagsCount = 0;
        var aiDraftsCount = 0;

        if (currentUserContext.HasPermission(PermissionKey.LqaReview))
        {
            var lqaSummary = await lqaSummaryProvider.GetScopedSummaryAsync(
                currentUserContext.AccessibleProjectIds,
                currentUserContext.AccessibleEnvironmentIds,
                currentUserContext.IsAdmin,
                previewTake: 3,
                cancellationToken);

            lqaQueue = lqaSummary.TopReviewItems
                .Select(item => new DashboardLqaPreviewDto(
                    item.Id,
                    item.ProjectId,
                    item.ProjectName,
                    item.ProjectSlot,
                    item.KeyPath,
                    item.Locale,
                    item.RuleQaLabel,
                    item.RuleQaStatus))
                .ToArray();

            ruleQaFlagsCount = lqaSummary.BlockingRuleQaCount;
            aiDraftsCount = Math.Max(0, lqaSummary.PendingCount - lqaSummary.BlockingRuleQaCount);
        }

        return new DashboardSummaryDto(lqaQueue, preview, ruleQaFlagsCount, aiDraftsCount, activeLocalesCount);
    }
}