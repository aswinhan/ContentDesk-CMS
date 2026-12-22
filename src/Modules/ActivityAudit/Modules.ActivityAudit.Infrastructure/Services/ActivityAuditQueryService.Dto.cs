namespace Modules.ActivityAudit.Infrastructure.Services;

internal sealed partial class ActivityAuditQueryService
{
    private static AuditEventDto MapEventDto(AuditLogEntry entry)
    {
        var (beforeValue, afterValue) = ActivityAuditPublicApiService.ExtractBeforeAfter(entry.BeforeAfterDiff);
        JsonNode? diffNode = null;
        try
        {
            diffNode = JsonNode.Parse(entry.BeforeAfterDiff);
        }
        catch
        {
            // Keep null if unparseable
        }

        var uiActorType = entry.ActorType switch
        {
            AuditActorRoleType.Human => "Human",
            AuditActorRoleType.AiEngine => "AI",
            AuditActorRoleType.ApiToken => "API",
            AuditActorRoleType.System => "System",
            _ => "Human"
        };

        return new AuditEventDto(
            entry.EventId.ToString("D"),
            entry.EventId,
            entry.SequenceNumber,
            entry.OccurredAtUtc.ToUniversalTime().ToString("yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture),
            entry.OccurredAtUtc,
            entry.ActorName,
            entry.ActorEmail,
            uiActorType,
            entry.ActionType,
            entry.ActionType,
            entry.ProjectId?.ToString("D") ?? string.Empty,
            entry.ProjectName ?? "Platform",
            entry.EnvironmentId,
            entry.EnvironmentName ?? "Platform",
            entry.ContainerId,
            entry.TargetKey,
            beforeValue,
            afterValue,
            diffNode,
            entry.CurrentHash,
            entry.PreviousHash,
            entry.CurrentHash,
            entry.CorrelationId,
            entry.MandatoryReason,
            entry.MandatoryReason);
    }
}