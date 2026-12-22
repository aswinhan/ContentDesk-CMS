namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class ApiWebhooksService
{
    public async Task<Result<ProvisionTokenResponseDto>> ProvisionTokenAsync(
        ProvisionTokenRequest request,
        CancellationToken cancellationToken = default)
    {
        var project = await workspacePublicApi.GetProjectByIdAsync(request.ProjectId, cancellationToken);
        if (project is null)
        {
            return Result.Failure<ProvisionTokenResponseDto>(Error.NotFound("Delivery.ProjectNotFound", "Project was not found."));
        }

        var isProdAlias = string.Equals(request.ScopeType, "production_alias", StringComparison.OrdinalIgnoreCase);
        Guid? targetEnvId = null;
        string envLabel;

        if (isProdAlias)
        {
            var isAdminOrManager = currentUserContext.IsAdmin ||
                string.Equals(currentUserContext.RoleCode, RoleCode.Admin, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(currentUserContext.RoleCode, RoleCode.Manager, StringComparison.OrdinalIgnoreCase);
            var activeProdId = await workspacePublicApi.ResolveActiveProductionEnvironmentIdAsync(project.Id, cancellationToken);
            if (!isAdminOrManager && (!activeProdId.HasValue || !currentUserContext.HasScopeAccess(project.Id, activeProdId.Value)))
            {
                return Result.Failure<ProvisionTokenResponseDto>(
                    Error.Forbidden("Delivery.ProdAliasScopeForbidden", "You do not have access to provision a Production Alias token for this project."));
            }

            envLabel = "● production alias";
        }
        else
        {
            var envs = await workspacePublicApi.GetEnvironmentsByProjectAsync(project.Id, cancellationToken);
            var matched = envs.FirstOrDefault(e => string.Equals(e.Name, request.EnvName?.Trim(), StringComparison.OrdinalIgnoreCase));
            if (matched is null)
            {
                return Result.Failure<ProvisionTokenResponseDto>(Error.NotFound("Delivery.EnvironmentNotFound", "Target environment was not found."));
            }

            if (!currentUserContext.HasScopeAccess(project.Id, matched.Id))
            {
                return Result.Failure<ProvisionTokenResponseDto>(Error.Forbidden("Auth.ScopeForbidden", "Target environment is outside your RBAC scope."));
            }

            targetEnvId = matched.Id;
            envLabel = matched.Name;
        }

        var prefix = isProdAlias ? "cd_live" : "cd_stg";
        var shortId = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(4));
        var secret = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(16));
        var plainTextToken = $"{prefix}_{shortId}_{secret}";
        var maskedPreview = $"{prefix}_••••{shortId[^4..]}";
        var tokenHash = ApiAccessToken.ComputeSha256Hash(plainTextToken);

        var accessMode = string.Equals(request.AccessMode, "Read-Write", StringComparison.OrdinalIgnoreCase)
            ? TokenAccessMode.ReadWrite
            : TokenAccessMode.ReadOnly;

        var entity = ApiAccessToken.Create(
            Guid.NewGuid(), request.Name, project.Id,
            isProdAlias ? TokenScopeType.ProductionAlias : TokenScopeType.ExplicitEnvironment,
            targetEnvId, envLabel, accessMode, prefix, maskedPreview, tokenHash,
            currentUserContext.UserId, timeProvider.GetUtcNow());

        dbContext.ApiAccessTokens.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, project.Id, project.Name, targetEnvId, envLabel, null,
                "API_TOKEN_PROVISIONED", entity.Name, "—", $"{maskedPreview} ({accessMode})",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(new ProvisionTokenResponseDto(MapTokenDto(entity, project.Name, 0), plainTextToken));
    }

    public async Task<Result<bool>> RevokeTokenAsync(Guid tokenId, CancellationToken cancellationToken = default)
    {
        var entity = await dbContext.ApiAccessTokens.FirstOrDefaultAsync(t => t.Id == tokenId, cancellationToken);
        if (entity is null)
        {
            return Result.Failure<bool>(Error.NotFound("Delivery.TokenNotFound", "API token was not found."));
        }

        if (!currentUserContext.HasScopeAccess(entity.ProjectId, entity.TargetEnvironmentId))
        {
            return Result.Failure<bool>(Error.Forbidden("Auth.ScopeForbidden", "API token is outside your RBAC scope."));
        }

        entity.Revoke(timeProvider.GetUtcNow());
        await dbContext.SaveChangesAsync(cancellationToken);
        await tokenAuthService.EvictTokenCacheAsync(entity.TokenHash, cancellationToken);

        await auditApi.AppendAsync(
            new AuditEntryRequest(
                currentUserContext.UserId, currentUserContext.Email ?? "system@in.abb.com", currentUserContext.Email,
                AuditActorType.Human, entity.ProjectId, null, entity.TargetEnvironmentId, entity.EnvironmentNameSnapshot, null,
                "API_TOKEN_REVOKED", entity.Name, entity.MaskedPreview, "Revoked",
                currentUserContext.CorrelationId ?? Guid.NewGuid().ToString("N"), null),
            cancellationToken);

        return Result.Success(true);
    }
}
