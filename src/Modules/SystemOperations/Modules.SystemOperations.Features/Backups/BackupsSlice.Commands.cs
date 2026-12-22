namespace Modules.SystemOperations.Features.Backups;

[RequirePermission(PermissionKey.AdminBackup)]
public sealed record GetBackupsDashboardQuery(string? TypeFilter) : IQuery<SqlBackupDashboardDto>;

[RequirePermission(PermissionKey.AdminBackup)]
public sealed record CreateManualBackupCommand(
    string? Directory,
    string? FileName,
    string? Notes,
    bool UseCompression) : ICommand<CreateBackupResponseDto>;

[RequirePermission(PermissionKey.AdminBackup)]
public sealed record UpdateBackupScheduleCommand(UpdateBackupScheduleRequest Request)
    : ICommand<SaveBackupScheduleResponseDto>;

[RequirePermission(PermissionKey.AdminBackup)]
public sealed record RunScheduledBackupNowCommand : ICommand<RunScheduledBackupResponseDto>;

[RequirePermission(PermissionKey.AdminBackup)]
public sealed record RestoreDatabaseCommand(
    Guid? BackupId,
    string? SourceFileName,
    string? UploadedFileName,
    Stream? UploadedFileStream,
    long? UploadedFileLength,
    string MandatoryReason,
    string? ConfirmText) : ICommand<RestoreBackupResponseDto>;

[RequirePermission(PermissionKey.AdminBackup)]
public sealed record DownloadBackupQuery(Guid BackupId) : IQuery<BackupDownloadResult>;

[RequirePermission(PermissionKey.AdminBackup)]
public sealed record DeleteBackupCommand(Guid BackupId) : ICommand<bool>;

public sealed class CreateManualBackupValidator : AbstractValidator<CreateManualBackupCommand>
{
    public CreateManualBackupValidator()
    {
        RuleFor(command => command.FileName)
            .Must(fileName => string.IsNullOrWhiteSpace(fileName) || BackupPathValidator.ValidateFileName(fileName).IsSuccess)
            .WithMessage("Filename must match ^[A-Za-z0-9_-]{1,80}\\.bak$ with no path traversal.");

        RuleFor(command => command.Notes)
            .MaximumLength(1000);
    }
}

public sealed class UpdateBackupScheduleValidator : AbstractValidator<UpdateBackupScheduleCommand>
{
    public UpdateBackupScheduleValidator()
    {
        RuleFor(command => command.Request).NotNull();
        RuleFor(command => command.Request.Frequency)
            .NotEmpty()
            .Must(freq => string.Equals(freq, "Daily", StringComparison.OrdinalIgnoreCase) ||
                          string.Equals(freq, "Weekly", StringComparison.OrdinalIgnoreCase))
            .WithMessage("Frequency must be 'Daily' or 'Weekly'.");

        RuleFor(command => command.Request.RunTimeIst)
            .NotEmpty()
            .Must(time => BackupScheduleCalculator.TryParseRunTime(time, out _))
            .WithMessage("RunTimeIst must be a valid time (e.g. '02:00 AM' or '02:00').");

        RuleFor(command => command.Request.RetentionCount)
            .InclusiveBetween(1, 365);
    }
}

public sealed class RestoreDatabaseValidator : AbstractValidator<RestoreDatabaseCommand>
{
    public RestoreDatabaseValidator()
    {
        RuleFor(command => command.MandatoryReason)
            .NotEmpty().WithMessage("Mandatory Restore Reason is required.")
            .MaximumLength(1000);

        RuleFor(command => command.ConfirmText)
            .Must(confirm => string.IsNullOrWhiteSpace(confirm) || string.Equals(confirm.Trim(), "RESTORE", StringComparison.Ordinal))
            .WithMessage("Type RESTORE to confirm database restore.");

        RuleFor(command => command.SourceFileName)
            .Must(fileName => string.IsNullOrWhiteSpace(fileName) || BackupPathValidator.ValidateFileName(fileName).IsSuccess)
            .WithMessage("Source backup filename must match ^[A-Za-z0-9_-]{1,80}\\.bak$ with no path traversal.");

        RuleFor(command => command.UploadedFileName)
            .Must(fileName => string.IsNullOrWhiteSpace(fileName) || BackupPathValidator.ValidateFileName(fileName).IsSuccess)
            .WithMessage("Uploaded backup filename must match ^[A-Za-z0-9_-]{1,80}\\.bak$ with no path traversal.");
    }
}