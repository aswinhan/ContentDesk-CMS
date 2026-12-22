namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class DeliveryEndpointService
{
    private async Task<Error?> AuthorizeDeliveryRequestAsync(
        string? rawAuthorizationHeader,
        Guid projectId,
        EnvironmentInfoDto resolvedEnv,
        bool isProductionAlias,
        CancellationToken cancellationToken)
    {
        var bearerToken = ExtractBearerToken(rawAuthorizationHeader);
        if (!string.IsNullOrWhiteSpace(bearerToken) &&
            (bearerToken.StartsWith("cd_", StringComparison.OrdinalIgnoreCase) || !currentUserContext.IsAuthenticated))
        {
            var tokenInfo = await tokenAuthService.ValidateBearerTokenAsync(bearerToken, cancellationToken);
            if (tokenInfo is null)
            {
                return Error.Unauthorized("Delivery.InvalidToken", "API delivery token is invalid or revoked.");
            }

            if (tokenInfo.ProjectId != projectId)
            {
                return Error.Forbidden("Delivery.TokenScopeForbidden", "API token is not scoped to the requested project.");
            }

            if (tokenInfo.ScopeType == TokenScopeType.ProductionAlias)
            {
                if (!isProductionAlias && !resolvedEnv.IsActiveProduction)
                {
                    return Error.Forbidden("Delivery.TokenScopeForbidden", "Production Alias token cannot access non-production environments.");
                }
            }
            else if (tokenInfo.TargetEnvironmentId != resolvedEnv.Id)
            {
                return Error.Forbidden("Delivery.TokenScopeForbidden", "API token is not scoped to the requested environment.");
            }

            hitCounterService.RecordHit(tokenInfo.TokenId, timeProvider.GetUtcNow());
            return null;
        }

        if (!currentUserContext.IsAuthenticated)
        {
            return Error.Unauthorized("Auth.Unauthorized", "Authentication or a valid Delivery Bearer token is required.");
        }

        if (!currentUserContext.HasPermission(PermissionKey.DeliveryView))
        {
            return Error.Forbidden("Auth.Forbidden", "Missing required permission 'Delivery.View'.");
        }

        if (!currentUserContext.HasScopeAccess(projectId, isProductionAlias ? null : resolvedEnv.Id))
        {
            return Error.Forbidden("Auth.ScopeForbidden", "Project or environment is outside your RBAC scope.");
        }

        return null;
    }

    private static string? ExtractBearerToken(string? header)
    {
        if (string.IsNullOrWhiteSpace(header)) return null;
        const string prefix = "Bearer ";
        return header.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)
            ? header[prefix.Length..].Trim()
            : null;
    }

    private static bool MatchesIfNoneMatch(string? header, string etag)
    {
        if (string.IsNullOrWhiteSpace(header)) return false;
        var normalizedTarget = StripWeakPrefix(etag);
        foreach (var candidate in header.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (candidate == "*" ||
                string.Equals(candidate, etag, StringComparison.Ordinal) ||
                string.Equals(StripWeakPrefix(candidate), normalizedTarget, StringComparison.Ordinal))
            {
                return true;
            }
        }
        return false;
    }

    private static string StripWeakPrefix(string tag) =>
        tag.StartsWith("W/", StringComparison.OrdinalIgnoreCase) ? tag[2..].Trim() : tag.Trim();
}
