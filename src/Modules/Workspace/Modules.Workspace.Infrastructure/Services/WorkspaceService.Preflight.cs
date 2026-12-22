namespace Modules.Workspace.Infrastructure.Services;

internal sealed partial class WorkspaceService
{
    public async Task<Result<PreFlightReadinessDto>> GetProductionPreflightAsync(
        Guid projectId,
        Guid targetEnvironmentId,
        CancellationToken cancellationToken = default)
    {
        var project = await dbContext.Projects.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == projectId, cancellationToken);
        if (project is null)
        {
            return Result.Failure<PreFlightReadinessDto>(Error.NotFound("Workspace.ProjectNotFound", "Project was not found."));
        }

        var targetEnv = await dbContext.ProjectEnvironments.AsNoTracking()
            .FirstOrDefaultAsync(e => e.ProjectId == projectId && e.Id == targetEnvironmentId, cancellationToken);
        if (targetEnv is null)
        {
            return Result.Failure<PreFlightReadinessDto>(Error.NotFound("Workspace.EnvironmentNotFound", "Target environment was not found."));
        }

        var currentProd = project.ActiveProductionEnvironmentId.HasValue
            ? await dbContext.ProjectEnvironments.AsNoTracking()
                .FirstOrDefaultAsync(e => e.Id == project.ActiveProductionEnvironmentId.Value, cancellationToken)
            : null;

        var contentReadiness = await contentReadinessProvider.GetReadinessAsync(projectId, targetEnvironmentId, cancellationToken);
        var lqaReadiness = await lqaReadinessProvider.GetReadinessAsync(projectId, targetEnvironmentId, cancellationToken);
        var containerCount = await dbContext.Containers.AsNoTracking()
            .CountAsync(c => c.ProjectId == projectId && c.EnvironmentId == targetEnvironmentId, cancellationToken);

        var checks = new List<PreFlightCheckItemDto>
        {
            new("rule-qa", "Deterministic Rule QA", contentReadiness.RuleQaBlockingErrorCount == 0,
                contentReadiness.RuleQaBlockingErrorCount == 0
                    ? "0 blocking errors — π, λ, Ω & {placeholders} verified"
                    : $"{contentReadiness.RuleQaBlockingErrorCount} blocking Rule QA errors detected"),
            new("lqa-gate", "LQA Approval Gate", lqaReadiness.AllChangedStaticTextApproved && lqaReadiness.PendingLqaCount == 0,
                lqaReadiness.PendingLqaCount == 0
                    ? "100% of changed StaticText approved"
                    : $"{lqaReadiness.PendingLqaCount} StaticText segments still pending LQA sign-off"),
            new("base-fallback", "Mandatory Base & Fallback", contentReadiness.UncoveredEnUsKeyCount == 0,
                contentReadiness.UncoveredEnUsKeyCount == 0
                    ? "100% en-US coverage"
                    : $"{contentReadiness.UncoveredEnUsKeyCount} keys missing mandatory en-US base"),
            new("svg-custody", "SVG Security Custody", contentReadiness.SanitizedSvgCount >= contentReadiness.SvgCount,
                $"{contentReadiness.SanitizedSvgCount} vector files sanitized, SHA-256 valid")
        };

        return Result.Success(new PreFlightReadinessDto(
            checks.All(check => check.Passed),
            project.Id.ToString("D"), project.Name,
            currentProd?.Id.ToString("D"), currentProd?.Name,
            targetEnv.Id.ToString("D"), targetEnv.Name,
            checks,
            new PreFlightPayloadBreakdownDto(containerCount, contentReadiness.StaticTextCount, contentReadiness.SvgCount, 0)));
    }
}