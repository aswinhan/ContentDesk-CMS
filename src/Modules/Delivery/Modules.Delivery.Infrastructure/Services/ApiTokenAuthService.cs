namespace Modules.Delivery.Infrastructure.Services;

public sealed record ValidatedApiTokenInfo(
    Guid TokenId,
    Guid ProjectId,
    TokenScopeType ScopeType,
    Guid? TargetEnvironmentId,
    string EnvironmentNameSnapshot,
    TokenAccessMode AccessMode,
    byte[] TokenHash);

internal sealed class ApiTokenAuthService(
    DeliveryDbContext dbContext,
    HybridCache hybridCache)
{
    public const string TokensCacheTag = "delivery:tokens";

    public static string TokenCacheKey(string hexHash) => $"delivery:token:{hexHash}";

    public async Task<ValidatedApiTokenInfo?> ValidateBearerTokenAsync(
        string rawToken,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(rawToken))
        {
            return null;
        }

        var computedHash = ApiAccessToken.ComputeSha256Hash(rawToken.Trim());
        var hexHash = Convert.ToHexStringLower(computedHash);

        var cached = await hybridCache.GetOrCreateAsync<ValidatedApiTokenInfo?>(
            TokenCacheKey(hexHash),
            async cancel =>
            {
                var entity = await dbContext.ApiAccessTokens
                    .AsNoTracking()
                    .FirstOrDefaultAsync(t => t.TokenHash == computedHash && !t.IsRevoked, cancel);

                return entity is null
                    ? null
                    : new ValidatedApiTokenInfo(
                        entity.Id,
                        entity.ProjectId,
                        entity.ScopeType,
                        entity.TargetEnvironmentId,
                        entity.EnvironmentNameSnapshot,
                        entity.AccessMode,
                        entity.TokenHash);
            },
            tags: [TokensCacheTag],
            cancellationToken: cancellationToken);

        if (cached is null)
        {
            return null;
        }

        // Constant-time verification of the 32-byte SHA-256 token hash
        return CryptographicOperations.FixedTimeEquals(computedHash, cached.TokenHash)
            ? cached
            : null;
    }

    public async Task EvictTokenCacheAsync(byte[] tokenHash, CancellationToken cancellationToken = default)
    {
        var hexHash = Convert.ToHexStringLower(tokenHash);
        await hybridCache.RemoveAsync(TokenCacheKey(hexHash), cancellationToken);
        await hybridCache.RemoveByTagAsync(TokensCacheTag, cancellationToken);
    }
}
