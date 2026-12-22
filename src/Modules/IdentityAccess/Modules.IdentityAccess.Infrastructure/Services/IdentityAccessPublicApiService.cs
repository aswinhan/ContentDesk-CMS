namespace Modules.IdentityAccess.Infrastructure.Services;

internal sealed class IdentityAccessPublicApiService(IdentityAccessDbContext dbContext)
    : IIdentityAccessPublicApi
{
    public async Task<bool> IsEmailDomainAllowedAsync(
        string email,
        CancellationToken cancellationToken = default)
    {
        var domain = AllowedEmailDomain.ExtractDomainFromEmail(email);
        if (domain is null)
        {
            return false;
        }

        return await dbContext.AllowedEmailDomains
            .AsNoTracking()
            .AnyAsync(item => item.Domain == domain && item.IsActive, cancellationToken);
    }

    public async Task<IReadOnlyList<AllowedEmailDomainInfo>> GetAllowedEmailDomainsAsync(
        CancellationToken cancellationToken = default)
    {
        var rows = await dbContext.AllowedEmailDomains
            .AsNoTracking()
            .OrderByDescending(item => item.IsDefault)
            .ThenBy(item => item.Domain)
            .ToListAsync(cancellationToken);

        return rows
            .Select(item => new AllowedEmailDomainInfo(item.Id, item.Domain, item.IsDefault, item.IsActive))
            .ToArray();
    }
}