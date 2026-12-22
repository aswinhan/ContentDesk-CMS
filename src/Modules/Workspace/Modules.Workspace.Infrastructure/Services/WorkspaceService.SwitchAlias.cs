namespace Modules.Workspace.Infrastructure.Services;

internal sealed partial class WorkspaceService
{
    public async Task<Result<EnvironmentDto>> SwitchProductionAliasAsync(
        Guid projectId,
        Guid targetEnvironmentId,
        string mandatoryReason,
        bool isRollback,
        CancellationToken cancellationToken = default)
    {
        var project = await dbContext.Projects.FirstOrDefaultAsync(p => p.Id == projectId, cancellationToken);
        if (project is null)
        {
            return Result.Failure<EnvironmentDto>(Error.NotFound("Workspace.ProjectNotFound", "Project was not found."));
        }

        var targetEnv = await dbContext.ProjectEnvironments
            .FirstOrDefaultAsync(e => e.ProjectId == projectId && e.Id == targetEnvironmentId, cancellationToken);
        if (targetEnv is null)
        {
            return Result.Failure<EnvironmentDto>(Error.NotFound("Workspace.EnvironmentNotFound", "Target environment was not found."));
        }

        if (!isRollback)
        {
            var preflight = await GetProductionPreflightAsync(projectId, targetEnvironmentId, cancellationToken);
            if (preflight.IsFailure)
            {
                return Result.Failure<EnvironmentDto>(preflight.Error);
            }

            if (!preflight.Value.IsReady)
            {
                return Result.Failure<EnvironmentDto>(
                    Error.Validation("Workspace.PreflightFailed", "Pre-Flight safety checks failed."));
            }
        }

        var previousProdEnv = project.ActiveProductionEnvironmentId.HasValue
            ? await dbContext.ProjectEnvironments.AsNoTracking()
                .FirstOrDefaultAsync(e => e.Id == project.ActiveProductionEnvironmentId.Value, cancellationToken)
            : null;

        project.SetActiveProductionEnvironment(targetEnv.Id);
        targetEnv.PromoteToProductionVersion();

        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure<EnvironmentDto>(
                Error.Conflict("Workspace.ConcurrencyConflict", "Active Production alias was modified concurrently. Refresh and retry."));
        }

        await hybridCache.RemoveByTagAsync(WorkspacePublicApiService.ProdAliasCacheTag(project.Id), cancellationToken);
        await hybridCache.RemoveAsync(WorkspacePublicApiService.ProdAliasCacheKey(project.Id), cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, project.Id, project.Name, targetEnv.Id, targetEnv.Name, null,
                isRollback ? "PROD_ROLLBACK" : "PROD_ALIAS_SWITCH",
                "alias.active_production", previousProdEnv?.Name ?? "—", targetEnv.Name,
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), mandatoryReason),
            cancellationToken);

        var containerCount = await dbContext.Containers.AsNoTracking()
            .CountAsync(c => c.ProjectId == projectId && c.EnvironmentId == targetEnv.Id, cancellationToken);
        var envStats = await contentCatalogReadApi.GetEnvironmentStatsAsync([targetEnv.Id], cancellationToken);
        var stats = envStats.GetValueOrDefault(targetEnv.Id);

        return Result.Success(MapEnvironmentDto(
            targetEnv,
            isActiveProduction: true,
            containerCount,
            stats?.StaticTextCount ?? 0,
            stats?.SvgCount ?? 0,
            stats?.BlockingRuleQaErrors ?? 0));
    }
}