using Modules.ActivityAudit.Domain.Entities;

namespace Modules.ActivityAudit.Domain;

public static class AuditHashChainCalculator
{
    public const string GenesisHash = "0000000000000000000000000000000000000000000000000000000000000000";
    public const string RedactedPlaceholder = "[REDACTED]";

    private static readonly string[] SensitiveKeyTokens =
    [
        "password",
        "apikey",
        "token",
        "secret",
        "refreshtoken",
        "temppassword",
        "plaintexttoken",
        "privatekey"
    ];

    private static readonly JsonSerializerOptions CanonicalJsonOptions = new()
    {
        WriteIndented = false
    };

    public static string RedactBeforeAfterDiff(JsonNode? diffNode)
    {
        if (diffNode is null)
        {
            return "{}";
        }

        var cloned = diffNode.DeepClone();
        RedactNodeInPlace(cloned);
        return CanonicalizeNode(cloned).ToJsonString(CanonicalJsonOptions);
    }

    public static string BuildAndRedactDiff(
        string? targetKey,
        string? beforeValue,
        string? afterValue,
        JsonNode? extraDiff)
    {
        if (extraDiff is JsonObject extraObject)
        {
            var copy = extraObject.DeepClone().AsObject();
            if (!copy.ContainsKey("targetKey") && !string.IsNullOrWhiteSpace(targetKey))
            {
                copy["targetKey"] = targetKey;
            }

            if (!copy.ContainsKey("before") && beforeValue is not null)
            {
                copy["before"] = beforeValue;
            }

            if (!copy.ContainsKey("after") && afterValue is not null)
            {
                copy["after"] = afterValue;
            }

            return RedactBeforeAfterDiff(copy);
        }

        var root = new JsonObject
        {
            ["targetKey"] = targetKey ?? string.Empty,
            ["before"] = beforeValue ?? string.Empty,
            ["after"] = afterValue ?? string.Empty
        };

        if (extraDiff is not null)
        {
            root["payload"] = extraDiff.DeepClone();
        }

        return RedactBeforeAfterDiff(root);
    }

    public static string ComputeEntryHash(
        string previousHash,
        long sequenceNumber,
        Guid eventId,
        DateTimeOffset occurredAtUtc,
        string actorEmail,
        AuditActorRoleType actorType,
        Guid? projectId,
        Guid? environmentId,
        string actionType,
        string correlationId,
        string? mandatoryReason,
        string beforeAfterDiffJson)
    {
        var utc = occurredAtUtc.ToUniversalTime();
        var canonicalDiff = CanonicalizeJsonString(beforeAfterDiffJson);
        var canonical = $"{sequenceNumber}|{eventId:N}|{utc:O}|{actorEmail}|{actorType}|{projectId}|{environmentId}|{actionType}|{correlationId}|{mandatoryReason}|{canonicalDiff}";
        var inputBytes = Encoding.UTF8.GetBytes($"{previousHash}:{canonical}");
        var hashBytes = SHA256.HashData(inputBytes);
        return Convert.ToHexStringLower(hashBytes);
    }

    public static string CanonicalizeJsonString(string rawJson)
    {
        if (string.IsNullOrWhiteSpace(rawJson))
        {
            return "{}";
        }

        try
        {
            var parsed = JsonNode.Parse(rawJson);
            return parsed is null ? "{}" : CanonicalizeNode(parsed).ToJsonString(CanonicalJsonOptions);
        }
        catch
        {
            return rawJson;
        }
    }

    private static JsonNode CanonicalizeNode(JsonNode node)
    {
        switch (node)
        {
            case JsonObject obj:
            {
                var sorted = new JsonObject();
                foreach (var key in obj.Select(pair => pair.Key).OrderBy(k => k, StringComparer.Ordinal))
                {
                    var val = obj[key];
                    sorted[key] = val is null ? null : CanonicalizeNode(val);
                }
                return sorted;
            }
            case JsonArray arr:
            {
                var canonicalArray = new JsonArray();
                foreach (var item in arr)
                {
                    canonicalArray.Add(item is null ? null : CanonicalizeNode(item));
                }
                return canonicalArray;
            }
            default:
                return node.DeepClone();
        }
    }

    private static void RedactNodeInPlace(JsonNode? node)
    {
        switch (node)
        {
            case JsonObject jsonObject:
            {
                foreach (var key in jsonObject.Select(pair => pair.Key).ToArray())
                {
                    if (IsSensitivePropertyName(key))
                    {
                        jsonObject[key] = JsonValue.Create(RedactedPlaceholder);
                    }
                    else
                    {
                        RedactNodeInPlace(jsonObject[key]);
                    }
                }
                break;
            }
            case JsonArray jsonArray:
            {
                foreach (var element in jsonArray)
                {
                    RedactNodeInPlace(element);
                }
                break;
            }
        }
    }

    public static bool IsSensitivePropertyName(string propertyName)
    {
        if (string.IsNullOrWhiteSpace(propertyName))
        {
            return false;
        }

        var normalized = propertyName.Replace("_", string.Empty, StringComparison.Ordinal)
            .Replace("-", string.Empty, StringComparison.Ordinal)
            .ToLowerInvariant();

        foreach (var token in SensitiveKeyTokens)
        {
            if (normalized.Contains(token, StringComparison.Ordinal))
            {
                return true;
            }
        }

        return false;
    }
}