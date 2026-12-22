namespace Modules.IdentityAccess.Features.Admin.AllowedDomains;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record GetAllowedDomainsQuery : IQuery<IReadOnlyList<AllowedDomainDto>>;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record ReplaceAllowedDomainsCommand(
    IReadOnlyList<AllowedDomainInput> Domains) : ICommand<IReadOnlyList<AllowedDomainDto>>;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record AddAllowedDomainCommand(
    string Domain,
    string? Description) : ICommand<AllowedDomainDto>;

[RequirePermission(PermissionKey.AdminAccess)]
public sealed record DeleteAllowedDomainCommand(Guid DomainId) : ICommand<bool>;

public sealed record AddAllowedDomainRequest(string Domain, string? Description);

public sealed record ReplaceAllowedDomainsRequest(IReadOnlyList<AllowedDomainInput> Domains);

public sealed class ReplaceAllowedDomainsValidator : AbstractValidator<ReplaceAllowedDomainsCommand>
{
    public ReplaceAllowedDomainsValidator()
    {
        RuleFor(command => command.Domains)
            .NotNull().WithMessage("Domains list is required.");

        RuleForEach(command => command.Domains).ChildRules(item =>
        {
            item.RuleFor(domain => domain.Domain)
                .NotEmpty()
                .Must(domain => AllowedEmailDomain.NormalizeDomain(domain).Contains('.', StringComparison.Ordinal))
                .WithMessage("Each domain must be a valid corporate domain (e.g., in.abb.com).");
        });
    }
}

public sealed class AddAllowedDomainValidator : AbstractValidator<AddAllowedDomainCommand>
{
    public AddAllowedDomainValidator()
    {
        RuleFor(command => command.Domain)
            .NotEmpty()
            .Must(domain => AllowedEmailDomain.NormalizeDomain(domain).Contains('.', StringComparison.Ordinal))
            .WithMessage("Provide a valid corporate domain (e.g., abb.com).");
    }
}

internal sealed class GetAllowedDomainsHandler(IAllowedDomainAdminService service)
    : IQueryHandler<GetAllowedDomainsQuery, IReadOnlyList<AllowedDomainDto>>
{
    public async Task<Result<IReadOnlyList<AllowedDomainDto>>> Handle(
        GetAllowedDomainsQuery query,
        CancellationToken cancellationToken) =>
        Result.Success(await service.GetAllAsync(cancellationToken));
}

internal sealed class ReplaceAllowedDomainsHandler(IAllowedDomainAdminService service)
    : ICommandHandler<ReplaceAllowedDomainsCommand, IReadOnlyList<AllowedDomainDto>>
{
    public Task<Result<IReadOnlyList<AllowedDomainDto>>> Handle(
        ReplaceAllowedDomainsCommand command,
        CancellationToken cancellationToken) =>
        service.ReplaceDomainsAsync(command.Domains, cancellationToken);
}

internal sealed class AddAllowedDomainHandler(IAllowedDomainAdminService service)
    : ICommandHandler<AddAllowedDomainCommand, AllowedDomainDto>
{
    public Task<Result<AllowedDomainDto>> Handle(
        AddAllowedDomainCommand command,
        CancellationToken cancellationToken) =>
        service.AddDomainAsync(command.Domain, command.Description, cancellationToken);
}

internal sealed class DeleteAllowedDomainHandler(IAllowedDomainAdminService service)
    : ICommandHandler<DeleteAllowedDomainCommand, bool>
{
    public async Task<Result<bool>> Handle(
        DeleteAllowedDomainCommand command,
        CancellationToken cancellationToken)
    {
        var result = await service.DeleteDomainAsync(command.DomainId, cancellationToken);
        return result.IsSuccess ? Result.Success(true) : Result.Failure<bool>(result.Error);
    }
}

internal sealed class AllowedDomainsEndpoint : IEndpoint
{
    public void MapEndpoint(IEndpointRouteBuilder app)
    {
        app.MapGet("/admin/allowed-domains", async (
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(new GetAllowedDomainsQuery(), cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("IdentityAccessAdmin");

        app.MapPut("/admin/allowed-domains", async (
            ReplaceAllowedDomainsRequest request,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(new ReplaceAllowedDomainsCommand(request.Domains), cancellationToken);
            return result.Match(Results.Ok, CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("IdentityAccessAdmin");

        app.MapPost("/admin/master-data/domains", async (
            AddAllowedDomainRequest request,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(
                new AddAllowedDomainCommand(request.Domain, request.Description),
                cancellationToken);
            return result.Match(
                dto => Results.Created($"/api/v1/admin/master-data/domains/{dto.Id}", dto),
                CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("IdentityAccessAdmin");

        app.MapDelete("/admin/master-data/domains/{id:guid}", async (
            Guid id,
            ISender sender,
            CancellationToken cancellationToken) =>
        {
            var result = await sender.Send(new DeleteAllowedDomainCommand(id), cancellationToken);
            return result.Match(_ => Results.NoContent(), CustomResults.Problem);
        })
        .RequireAuthorization()
        .WithTags("IdentityAccessAdmin");
    }
}