namespace Modules.ContentCatalog.Infrastructure.Services;

internal sealed partial class StaticTextCatalogService(
    ContentCatalogDbContext dbContext,
    IWorkspacePublicApi workspacePublicApi,
    IDeterministicRuleQaService ruleQaService,
    IActivityAuditPublicApi auditApi,
    IDeliveryWebhookPublisher webhookPublisher,
    ICurrentUserContext currentUserContext,
    CatalogGuardHelper guardHelper) : IStaticTextCatalogService
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private static string MapStatusToUiString(TranslationStatus status, bool isOutdated, IReadOnlyList<RuleQaFlag> flags)
    {
        if (flags.Any(f => f.Severity == RuleQaSeverity.Error))
        {
            return "qa_error";
        }

        if (isOutdated)
        {
            return "outdated";
        }

        return status switch
        {
            TranslationStatus.Published => "published",
            TranslationStatus.Approved => "approved",
            TranslationStatus.AiDraft => "ai_draft",
            TranslationStatus.NeedsReview => "needs_review",
            _ => "missing"
        };
    }

    private static TranslationStatus ParseTranslationStatus(string? rawStatus, bool sendToLqa, string valueText)
    {
        if (string.IsNullOrWhiteSpace(valueText))
        {
            return TranslationStatus.Missing;
        }

        if (sendToLqa && !string.Equals(rawStatus, "published", StringComparison.OrdinalIgnoreCase))
        {
            return TranslationStatus.NeedsReview;
        }

        return rawStatus?.Trim().ToLowerInvariant() switch
        {
            "published" => TranslationStatus.Published,
            "approved" => TranslationStatus.Approved,
            "ai_draft" or "aidraft" => TranslationStatus.AiDraft,
            "needs_review" or "needsreview" or "qa_error" or "outdated" => TranslationStatus.NeedsReview,
            _ => TranslationStatus.NeedsReview
        };
    }

    private static ContentFormatMode ParseFormatMode(string? rawFormatMode) =>
        string.Equals(rawFormatMode, "richtext", StringComparison.OrdinalIgnoreCase) ||
        string.Equals(rawFormatMode, "SanitizedHtml", StringComparison.OrdinalIgnoreCase)
            ? ContentFormatMode.SanitizedHtml
            : ContentFormatMode.PlainText;

    private static string FormatFormatMode(ContentFormatMode mode) =>
        mode == ContentFormatMode.SanitizedHtml ? "richtext" : "plain";

    private static StaticTextKeyDto MapToDto(
        StaticTextKey key,
        IReadOnlyList<StaticTextValue> values)
    {
        var enUs = values.FirstOrDefault(v => string.Equals(v.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase));
        var protectedTokens = DeserializeStringArray(key.ProtectedTokensJson);
        var translations = new Dictionary<string, StaticTextLocaleDto>(StringComparer.OrdinalIgnoreCase);

        foreach (var val in values)
        {
            if (string.Equals(val.LocaleCode, "en-US", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var flags = DeserializeFlags(val.RuleQaFlagsJson);
            translations[val.LocaleCode] = new StaticTextLocaleDto(
                val.LocaleCode,
                val.ValueText,
                MapStatusToUiString(val.Status, val.IsOutdated, flags),
                val.ConfidenceScore,
                val.IsOutdated,
                string.IsNullOrWhiteSpace(val.ValueText),
                flags,
                val.UpdatedBy ?? val.CreatedBy ?? "System",
                (val.UpdatedAtUtc ?? val.CreatedAtUtc).ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture));
        }

        return new StaticTextKeyDto(
            key.Id.ToString("D"),
            key.ProjectId.ToString("D"),
            key.EnvironmentId.ToString("D"),
            key.ContainerId.ToString("D"),
            key.KeyIdentifier,
            enUs?.ValueText ?? string.Empty,
            key.ContextNotes,
            FormatFormatMode(key.FormatMode),
            key.MaxCharacterLimit ?? 75,
            protectedTokens,
            translations);
    }

    private static string[] DeserializeStringArray(string json)
    {
        if (string.IsNullOrWhiteSpace(json) || json == "[]")
        {
            return [];
        }

        try
        {
            return JsonSerializer.Deserialize<string[]>(json, JsonOptions) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }

    private static RuleQaFlag[] DeserializeFlags(string json)
    {
        if (string.IsNullOrWhiteSpace(json) || json == "[]")
        {
            return [];
        }

        try
        {
            return JsonSerializer.Deserialize<RuleQaFlag[]>(json, JsonOptions) ?? [];
        }
        catch (JsonException)
        {
            return [];
        }
    }
}
