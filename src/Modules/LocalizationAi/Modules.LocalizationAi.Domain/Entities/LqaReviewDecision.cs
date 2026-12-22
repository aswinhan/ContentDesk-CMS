namespace Modules.LocalizationAi.Domain.Entities;

public enum LqaDecisionType
{
    Approved = 0,
    Rejected = 1,
    Edited = 2
}

public sealed class LqaReviewDecision : Entity
{
    private LqaReviewDecision()
    {
    }

    public Guid ProjectId { get; private set; }
    public Guid EnvironmentId { get; private set; }
    public Guid StaticTextValueId { get; private set; }
    public Guid ReviewerUserId { get; private set; }
    public LqaDecisionType Decision { get; private set; }
    public byte? AiConfidenceScoreSnapshot { get; private set; }
    public string RuleQaSnapshotJson { get; private set; } = "[]";
    public string? Notes { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static LqaReviewDecision Create(
        Guid id,
        Guid projectId,
        Guid environmentId,
        Guid staticTextValueId,
        Guid reviewerUserId,
        LqaDecisionType decision,
        byte? aiConfidenceScoreSnapshot,
        string ruleQaSnapshotJson,
        string? notes,
        DateTimeOffset utcNow)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(projectId);
        Guard.AgainstDefaultGuid(environmentId);
        Guard.AgainstDefaultGuid(staticTextValueId);
        Guard.AgainstDefaultGuid(reviewerUserId);

        return new LqaReviewDecision
        {
            Id = id,
            ProjectId = projectId,
            EnvironmentId = environmentId,
            StaticTextValueId = staticTextValueId,
            ReviewerUserId = reviewerUserId,
            Decision = decision,
            AiConfidenceScoreSnapshot = aiConfidenceScoreSnapshot,
            RuleQaSnapshotJson = string.IsNullOrWhiteSpace(ruleQaSnapshotJson) ? "[]" : ruleQaSnapshotJson,
            Notes = string.IsNullOrWhiteSpace(notes) ? null : notes.Trim(),
            CreatedAtUtc = utcNow
        };
    }
}
