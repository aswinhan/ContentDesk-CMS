namespace Modules.SystemOperations.Features.Backups;

internal sealed class GetBackupsDashboardHandler(
    ISqlBackupService backupService,
    ICurrentUserContext currentUserContext)
    : IQueryHandler<GetBackupsDashboardQuery, SqlBackupDashboardDto>
{
    public Task<Result<SqlBackupDashboardDto>> Handle(
        GetBackupsDashboardQuery query,
        CancellationToken cancellationToken) =>
        !currentUserContext.IsAdmin
            ? Task.FromResult(Result.Failure<SqlBackupDashboardDto>(Error.Forbidden("SysOps.AdminOnly", "SQL Server backups are restricted to Administrators.")))
            : backupService.GetDashboardAsync(query.TypeFilter, cancellationToken);
}

internal sealed class CreateManualBackupHandler(
    ISqlBackupService backupService,
    ICurrentUserContext currentUserContext)
    : ICommandHandler<CreateManualBackupCommand, CreateBackupResponseDto>
{
    public Task<Result<CreateBackupResponseDto>> Handle(
        CreateManualBackupCommand command,
        CancellationToken cancellationToken) =>
        !currentUserContext.IsAdmin
            ? Task.FromResult(Result.Failure<CreateBackupResponseDto>(Error.Forbidden("SysOps.AdminOnly", "SQL Server backups are restricted to Administrators.")))
            : backupService.CreateManualBackupAsync(command.Directory, command.FileName, command.Notes, command.UseCompression, cancellationToken);
}

internal sealed class UpdateBackupScheduleHandler(
    ISqlBackupService backupService,
    ICurrentUserContext currentUserContext)
    : ICommandHandler<UpdateBackupScheduleCommand, SaveBackupScheduleResponseDto>
{
    public Task<Result<SaveBackupScheduleResponseDto>> Handle(
        UpdateBackupScheduleCommand command,
        CancellationToken cancellationToken) =>
        !currentUserContext.IsAdmin
            ? Task.FromResult(Result.Failure<SaveBackupScheduleResponseDto>(Error.Forbidden("SysOps.AdminOnly", "Backup schedule management is restricted to Administrators.")))
            : backupService.UpdateScheduleAsync(command.Request, cancellationToken);
}

internal sealed class RunScheduledBackupNowHandler(
    ISqlBackupService backupService,
    ICurrentUserContext currentUserContext)
    : ICommandHandler<RunScheduledBackupNowCommand, RunScheduledBackupResponseDto>
{
    public Task<Result<RunScheduledBackupResponseDto>> Handle(
        RunScheduledBackupNowCommand command,
        CancellationToken cancellationToken) =>
        !currentUserContext.IsAdmin
            ? Task.FromResult(Result.Failure<RunScheduledBackupResponseDto>(Error.Forbidden("SysOps.AdminOnly", "Running scheduled backups is restricted to Administrators.")))
            : backupService.RunScheduledBackupNowAsync(cancellationToken);
}

internal sealed class RestoreDatabaseHandler(
    ISqlBackupService backupService,
    ICurrentUserContext currentUserContext)
    : ICommandHandler<RestoreDatabaseCommand, RestoreBackupResponseDto>
{
    public Task<Result<RestoreBackupResponseDto>> Handle(
        RestoreDatabaseCommand command,
        CancellationToken cancellationToken) =>
        !currentUserContext.IsAdmin
            ? Task.FromResult(Result.Failure<RestoreBackupResponseDto>(Error.Forbidden("SysOps.AdminOnly", "Database restore is restricted to Administrators.")))
            : backupService.RestoreDatabaseAsync(
                command.BackupId,
                command.SourceFileName,
                command.UploadedFileName,
                command.UploadedFileStream,
                command.UploadedFileLength,
                command.MandatoryReason,
                cancellationToken);
}

internal sealed class DownloadBackupHandler(
    ISqlBackupService backupService,
    ICurrentUserContext currentUserContext)
    : IQueryHandler<DownloadBackupQuery, BackupDownloadResult>
{
    public Task<Result<BackupDownloadResult>> Handle(
        DownloadBackupQuery query,
        CancellationToken cancellationToken) =>
        !currentUserContext.IsAdmin
            ? Task.FromResult(Result.Failure<BackupDownloadResult>(Error.Forbidden("SysOps.AdminOnly", "Backup download is restricted to Administrators.")))
            : backupService.GetDownloadFileAsync(query.BackupId, cancellationToken);
}

internal sealed class DeleteBackupHandler(
    ISqlBackupService backupService,
    ICurrentUserContext currentUserContext)
    : ICommandHandler<DeleteBackupCommand, bool>
{
    public Task<Result<bool>> Handle(
        DeleteBackupCommand command,
        CancellationToken cancellationToken) =>
        !currentUserContext.IsAdmin
            ? Task.FromResult(Result.Failure<bool>(Error.Forbidden("SysOps.AdminOnly", "Deleting backups is restricted to Administrators.")))
            : backupService.DeleteBackupAsync(command.BackupId, cancellationToken);
}