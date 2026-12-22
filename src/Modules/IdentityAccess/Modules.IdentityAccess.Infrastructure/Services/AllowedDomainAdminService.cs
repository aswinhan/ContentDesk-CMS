namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed class AllowedDomainAdminService(
    IdentityAccessDbContext dbContext,
    IActivityAuditPublicApi auditApi,
    ICurrentUserContext currentUserContext,
    TimeProvider timeProvider) : IAllowedDomainAdminService
{
    public async Task<IReadOnlyList<AllowedDomainDto>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        var rows = await dbContext.AllowedEmailDomains
            .AsNoTracking()
            .OrderByDescending(domain => domain.IsDefault)
            .ThenBy(domain => domain.Domain)
            .ToListAsync(cancellationToken);

        return rows.Select(MapDto).ToArray();
    }

    public async Task<Result<IReadOnlyList<AllowedDomainDto>>> ReplaceDomainsAsync(
        IReadOnlyList<AllowedDomainInput> domains,
        CancellationToken cancellationToken = default)
    {
        var existing = await dbContext.AllowedEmailDomains.ToListAsync(cancellationToken);
        var defaultRow = existing.FirstOrDefault(item => item.IsDefault);

        foreach (var row in existing.Where(item => !item.IsDefault))
        {
            dbContext.AllowedEmailDomains.Remove(row);
        }

        var utcNow = timeProvider.GetUtcNow();
        foreach (var input in domains)
        {
            var normalized = AllowedEmailDomain.NormalizeDomain(input.Domain);
            if (defaultRow is not null && string.Equals(normalized, defaultRow.Domain, StringComparison.OrdinalIgnoreCase))
            {
                defaultRow.SetActive(true);
                continue;
            }

            if (dbContext.AllowedEmailDomains.Local.Any(item => item.Domain == normalized))
            {
                continue;
            }

            dbContext.AllowedEmailDomains.Add(AllowedEmailDomain.Create(
                Guid.NewGuid(),
                normalized,
                input.Description ?? "Verified Corporate Email Domain",
                isDefault: false,
                isActive: input.Active,
                utcNow));
        }

        await dbContext.SaveChangesAsync(cancellationToken);
        await LogDomainAuditAsync("ADMIN_ALLOWED_DOMAINS_UPDATED", "identity.allowed_domains", $"{existing.Count} domain(s)", $"{domains.Count} domain(s)", cancellationToken);

        return Result.Success(await GetAllAsync(cancellationToken));
    }

    public async Task<Result<AllowedDomainDto>> AddDomainAsync(
        string domain,
        string? description,
        CancellationToken cancellationToken = default)
    {
        var normalized = AllowedEmailDomain.NormalizeDomain(domain);
        var exists = await dbContext.AllowedEmailDomains
            .AsNoTracking()
            .AnyAsync(item => item.Domain == normalized, cancellationToken);

        if (exists)
        {
            return Result.Failure<AllowedDomainDto>(
                Error.Conflict("Identity.DuplicateDomain", $"@{normalized} is already allowlisted."));
        }

        var entity = AllowedEmailDomain.Create(
            Guid.NewGuid(), normalized, description ?? "Verified Corporate Email Domain", false, true, timeProvider.GetUtcNow());

        dbContext.AllowedEmailDomains.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
        await LogDomainAuditAsync("ADMIN_ALLOWED_DOMAIN_ADDED", entity.Domain, "none", entity.Domain, cancellationToken);

        return Result.Success(MapDto(entity));
    }

    public async Task<Result> DeleteDomainAsync(
        Guid domainId,
        CancellationToken cancellationToken = default)
    {
        var entity = await dbContext.AllowedEmailDomains
            .FirstOrDefaultAsync(item => item.Id == domainId, cancellationToken);

        if (entity is null)
        {
            return Result.Failure(Error.NotFound("Identity.DomainNotFound", "Allowed email domain was not found."));
        }

        if (entity.IsDefault)
        {
            return Result.Failure(Error.Validation("Identity.LockedDefaultDomain", $"Default @{entity.Domain} domain cannot be removed."));
        }

        dbContext.AllowedEmailDomains.Remove(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
        await LogDomainAuditAsync("ADMIN_ALLOWED_DOMAIN_REMOVED", entity.Domain, entity.Domain, "removed", cancellationToken);

        return Result.Success();
    }

    private Task<AuditAppendResult> LogDomainAuditAsync(string action, string targetKey, string beforeValue, string afterValue, CancellationToken ct) =>
        auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId,
                currentUserContext.Email ?? "system@in.abb.com",
                currentUserContext.Email,
                AuditActorType.System,
                null, "Platform", null, "Platform", null,
                action, targetKey, beforeValue, afterValue,
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            ct);

    private static AllowedDomainDto MapDto(AllowedEmailDomain entity) =>
        new(entity.Id.ToString("D"), entity.Domain, entity.Description, entity.IsDefault, entity.IsActive,
            entity.CreatedAtUtc.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));
}