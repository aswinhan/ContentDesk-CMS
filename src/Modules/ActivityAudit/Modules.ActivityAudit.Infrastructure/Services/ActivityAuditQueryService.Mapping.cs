namespace Modules.ActivityAudit.Infrastructure.Services;

internal sealed partial class ActivityAuditQueryService
{
    private IQueryable<AuditLogEntry> ApplyFilters(
        IQueryable<AuditLogEntry> query,
        AuditEventsQueryCriteria criteria)
    {
        if (criteria.ProjectId.HasValue)
        {
            var projectId = criteria.ProjectId.Value;
            query = query.Where(entry => entry.ProjectId == projectId);
        }

        if (criteria.EnvironmentId.HasValue)
        {
            var environmentId = criteria.EnvironmentId.Value;
            query = query.Where(entry => entry.EnvironmentId == environmentId);
        }

        if (!string.IsNullOrWhiteSpace(criteria.EnvironmentName))
        {
            var envName = criteria.EnvironmentName.Trim();
            query = query.Where(entry => entry.EnvironmentName == envName);
        }

        if (!string.IsNullOrWhiteSpace(criteria.ActionType))
        {
            var actionType = criteria.ActionType.Trim();
            query = query.Where(entry => entry.ActionType == actionType);
        }

        if (!string.IsNullOrWhiteSpace(criteria.ActorType) && TryParseActorType(criteria.ActorType, out var parsedActorType))
        {
            query = query.Where(entry => entry.ActorType == parsedActorType);
        }

        if (!string.IsNullOrWhiteSpace(criteria.Tab))
        {
            var tab = criteria.Tab.Trim().ToLowerInvariant();
            if (tab == "hotfixes")
            {
                query = query.Where(entry =>
                    entry.ActionType == "PROD_ALIAS_SWITCH" ||
                    entry.ActionType == "LIVE_HOTFIX" ||
                    entry.ActionType == "PROD_ROLLBACK" ||
                    entry.ActionType == "ENV_CLONE_COMPLETED");
            }
            else if (tab == "ai")
            {
                query = query.Where(entry =>
                    entry.ActorType == AuditActorRoleType.AiEngine ||
                    entry.ActionType.Contains("AI_"));
            }
            else if (tab == "rbac")
            {
                if (!currentUserContext.IsAdmin)
                {
                    query = query.Where(_ => false);
                }
                else
                {
                    query = query.Where(entry =>
                        entry.ActorType == AuditActorRoleType.System ||
                        entry.ActionType.StartsWith("RBAC_") ||
                        entry.ActionType.StartsWith("ADMIN_") ||
                        entry.ActionType.Contains("SOFT_DELETE"));
                }
            }
        }

        if (!string.IsNullOrWhiteSpace(criteria.Search))
        {
            var term = criteria.Search.Trim();
            query = query.Where(entry =>
                entry.ActorName.Contains(term) ||
                entry.ActorEmail.Contains(term) ||
                entry.ActionType.Contains(term) ||
                entry.TargetKey.Contains(term) ||
                (entry.ProjectName != null && entry.ProjectName.Contains(term)) ||
                (entry.EnvironmentName != null && entry.EnvironmentName.Contains(term)) ||
                entry.CurrentHash.Contains(term));
        }

        return query;
    }

    private static async Task<AuditKpisDto> ComputeKpisAsync(
        IQueryable<AuditLogEntry> baseScopedQuery,
        CancellationToken cancellationToken)
    {
        var visibleEvents = await baseScopedQuery.CountAsync(cancellationToken);
        var prodHotfixEvents = await baseScopedQuery.CountAsync(
            entry => entry.ActionType == "PROD_ALIAS_SWITCH" ||
                     entry.ActionType == "LIVE_HOTFIX" ||
                     entry.ActionType == "PROD_ROLLBACK",
            cancellationToken);
        var aiRuns = await baseScopedQuery.CountAsync(
            entry => entry.ActorType == AuditActorRoleType.AiEngine,
            cancellationToken);
        var rbacSoftDeleteActions = await baseScopedQuery.CountAsync(
            entry => entry.ActionType.StartsWith("RBAC_") || entry.ActionType.Contains("SOFT_DELETE"),
            cancellationToken);

        return new AuditKpisDto(visibleEvents, prodHotfixEvents, aiRuns, rbacSoftDeleteActions);
    }

    private static bool TryParseActorType(string rawActorType, out AuditActorRoleType actorType)
    {
        switch (rawActorType.Trim().ToLowerInvariant())
        {
            case "human":
                actorType = AuditActorRoleType.Human;
                return true;
            case "ai":
            case "aiengine":
                actorType = AuditActorRoleType.AiEngine;
                return true;
            case "api":
            case "apitoken":
                actorType = AuditActorRoleType.ApiToken;
                return true;
            case "system":
                actorType = AuditActorRoleType.System;
                return true;
            default:
                actorType = default;
                return false;
        }
    }
}