namespace Modules.ContentCatalog.Features.StaticText;

public sealed class CreateStaticTextValidator : AbstractValidator<CreateStaticTextCommand>
{
    public CreateStaticTextValidator()
    {
        RuleFor(command => command.TargetProjectId).NotEmpty();
        RuleFor(command => command.TargetEnvironmentId).NotEmpty();
        RuleFor(command => command.ContainerId).NotEmpty();
        RuleFor(command => command.KeyPath).NotEmpty().MinimumLength(3).MaximumLength(256);
        RuleFor(command => command.EnUsValue).NotEmpty();
        RuleFor(command => command.TranslatorNotes).MaximumLength(1000);
        RuleFor(command => command.MaxLength).GreaterThan(0).When(c => c.MaxLength.HasValue);
    }
}

public sealed class UpdateStaticTextValidator : AbstractValidator<UpdateStaticTextCommand>
{
    public UpdateStaticTextValidator()
    {
        RuleFor(command => command.TargetProjectId).NotEmpty();
        RuleFor(command => command.TargetEnvironmentId).NotEmpty();
        RuleFor(command => command.ContainerId).NotEmpty();
        RuleFor(command => command.KeyId).NotEmpty();
        RuleFor(command => command.EnUsValue).NotEmpty();
        RuleFor(command => command.TranslatorNotes).MaximumLength(1000);
        RuleFor(command => command.MaxLength).GreaterThan(0).When(c => c.MaxLength.HasValue);
    }
}

public sealed class SoftDeleteStaticTextValidator : AbstractValidator<SoftDeleteStaticTextCommand>
{
    public SoftDeleteStaticTextValidator()
    {
        RuleFor(command => command.TargetProjectId).NotEmpty();
        RuleFor(command => command.TargetEnvironmentId).NotEmpty();
        RuleFor(command => command.ContainerId).NotEmpty();
        RuleFor(command => command.KeyId).NotEmpty();
        RuleFor(command => command.MandatoryReason).NotEmpty().MaximumLength(1000);
    }
}

public sealed class SoftDeleteBatchValidator : AbstractValidator<SoftDeleteBatchCommand>
{
    public SoftDeleteBatchValidator()
    {
        RuleFor(command => command.TargetProjectId).NotEmpty();
        RuleFor(command => command.TargetEnvironmentId).NotEmpty();
        RuleFor(command => command.ContainerId).NotEmpty();
        RuleFor(command => command.KeyIds).NotEmpty();
        RuleFor(command => command.MandatoryReason).NotEmpty().MaximumLength(1000);
    }
}
