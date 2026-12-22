namespace Modules.IdentityAccess.Domain.Entities;

public sealed class AllowedEmailDomain : Entity
{
    private AllowedEmailDomain()
    {
    }

    public string Domain { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public bool IsDefault { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static AllowedEmailDomain Create(
        Guid id,
        string domain,
        string description,
        bool isDefault,
        bool isActive,
        DateTimeOffset createdAtUtc)
    {
        Guard.AgainstDefaultGuid(id);
        var normalized = NormalizeDomain(domain);
        Guard.AgainstNullOrWhiteSpace(normalized);

        return new AllowedEmailDomain
        {
            Id = id,
            Domain = normalized,
            Description = string.IsNullOrWhiteSpace(description) ? "Verified Corporate Email Domain" : description.Trim(),
            IsDefault = isDefault,
            IsActive = isDefault || isActive,
            CreatedAtUtc = createdAtUtc.ToUniversalTime()
        };
    }

    public void SetActive(bool isActive)
    {
        if (IsDefault)
        {
            IsActive = true;
            return;
        }

        IsActive = isActive;
    }

    public static string NormalizeDomain(string rawDomain) =>
        (rawDomain ?? string.Empty).Trim().TrimStart('@').ToLowerInvariant();

    public static string? ExtractDomainFromEmail(string email)
    {
        if (string.IsNullOrWhiteSpace(email))
        {
            return null;
        }

        var trimmed = email.Trim().ToLowerInvariant();
        var atIndex = trimmed.LastIndexOf('@');
        if (atIndex <= 0 || atIndex >= trimmed.Length - 1)
        {
            return null;
        }

        return trimmed[(atIndex + 1)..];
    }
}