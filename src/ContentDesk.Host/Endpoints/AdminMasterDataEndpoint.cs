namespace ContentDesk.Host.Endpoints;

internal sealed class AdminMasterDataEndpoint : IEndpoint
{
    public sealed record MasterDataAggregateResponse(
        AiProviderConfigDto AiConfig,
        IReadOnlyList<SupportedLocaleDto> Locales,
        IReadOnlyList<AllowedDomainDto> AllowedDomains,
        IReadOnlyList<string> AllowedWebhookHosts);

    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/admin/master-data", async (
            ICurrentUserContext currentUserContext,
            IAiProviderAdminService aiService,
            IWorkspaceService workspaceService,
            IAllowedDomainAdminService domainService,
            IApiWebhooksService webhooksService,
            CancellationToken ct) =>
        {
            if (!currentUserContext.HasPermission(PermissionKey.AdminAccess))
            {
                return CustomResults.Problem(Error.Forbidden("Auth.Forbidden", "Only Admins can access Master Data & AI settings."));
            }

            var aiConfig = await aiService.GetConfigAsync(ct);
            var locales = await workspaceService.GetLocalesAsync(ct);
            var domains = await domainService.GetAllAsync(ct);
            var hosts = await webhooksService.GetAllowedHostsAsync(ct);

            return Results.Ok(new MasterDataAggregateResponse(aiConfig, locales, domains, hosts));
        })
        .RequireAuthorization()
        .WithTags("MasterDataAdmin");
    }
}
