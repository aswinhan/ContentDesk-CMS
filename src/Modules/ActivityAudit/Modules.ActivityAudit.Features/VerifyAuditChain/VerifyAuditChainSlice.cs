namespace Modules.ActivityAudit.Features.VerifyAuditChain;

[RequirePermission(PermissionKey.AuditView)]
public sealed record VerifyAuditChainCommand : ICommand<AuditChainVerificationDto>;

internal sealed class VerifyAuditChainHandler(IActivityAuditQueryService queryService)
    : ICommandHandler<VerifyAuditChainCommand, AuditChainVerificationDto>
{
    public async Task<Result<AuditChainVerificationDto>> Handle(
        VerifyAuditChainCommand command,
        CancellationToken cancellationToken)
    {
        var verification = await queryService.VerifyChainAsync(cancellationToken);
        return Result.Success(verification);
    }
}

internal sealed class VerifyAuditChainEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapPost("/audit/verify-chain", async (
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(new VerifyAuditChainCommand(), cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("ActivityAudit");

        app.MapPost("/admin/audit/verify", async (
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(new VerifyAuditChainCommand(), cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("ActivityAudit");
    }
}