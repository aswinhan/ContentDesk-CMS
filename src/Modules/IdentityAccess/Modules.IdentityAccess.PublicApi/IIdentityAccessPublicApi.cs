namespace Modules.IdentityAccess.PublicApi;

public sealed record AllowedEmailDomainInfo(
    Guid Id,
    string Domain,
    bool IsDefault,
    bool IsActive);

public interface IIdentityAccessPublicApi
{
    Task<bool> IsEmailDomainAllowedAsync(
        string email,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<AllowedEmailDomainInfo>> GetAllowedEmailDomainsAsync(
        CancellationToken cancellationToken = default);
}