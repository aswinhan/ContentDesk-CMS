namespace Modules.SystemOperations.Domain.Services;

public static partial class BackupPathValidator
{
    public const string FileNamePattern = @"^[A-Za-z0-9_-]{1,80}\.bak$";

    [GeneratedRegex(FileNamePattern, RegexOptions.CultureInvariant)]
    private static partial Regex BackupFileNameRegex();

    [GeneratedRegex(@"^[A-Za-z0-9_.-]{1,128}$", RegexOptions.CultureInvariant)]
    private static partial Regex DatabaseIdentifierRegex();

    [GeneratedRegex(@"[^A-Za-z0-9_-]+", RegexOptions.CultureInvariant)]
    private static partial Regex NonIdentifierCharsRegex();

    public static Result<string> ValidateFileName(string? fileName)
    {
        if (string.IsNullOrWhiteSpace(fileName))
        {
            return Result.Failure<string>(
                Error.Validation("SysOps.InvalidBackupFilename", "Backup filename is required."));
        }

        var trimmed = fileName.Trim();
        if (trimmed.Contains("..", StringComparison.Ordinal) ||
            trimmed.Contains('/', StringComparison.Ordinal) ||
            trimmed.Contains('\\', StringComparison.Ordinal) ||
            trimmed.Contains(':', StringComparison.Ordinal) ||
            trimmed.Contains(';', StringComparison.Ordinal) ||
            trimmed.Contains('\'', StringComparison.Ordinal) ||
            trimmed.Contains('"', StringComparison.Ordinal) ||
            !BackupFileNameRegex().IsMatch(trimmed))
        {
            return Result.Failure<string>(
                Error.Validation(
                    "SysOps.InvalidBackupFilename",
                    "Filename must match ^[A-Za-z0-9_-]{1,80}\\.bak$ with no path traversal or special characters."));
        }

        return Result.Success(trimmed);
    }

    public static string GenerateAutoFileName(
        string? databaseName,
        DateTimeOffset utcNow,
        string timeZoneId = "Asia/Kolkata",
        string? suffix = null)
    {
        var timeZone = BackupScheduleCalculator.ResolveTimeZone(timeZoneId);
        var localTime = TimeZoneInfo.ConvertTime(utcNow, timeZone);

        var safeDbName = NonIdentifierCharsRegex().Replace(databaseName ?? "ContentDeskDb", "_").Trim('_');
        if (string.IsNullOrWhiteSpace(safeDbName))
        {
            safeDbName = "ContentDeskDb";
        }

        var safeSuffix = string.IsNullOrWhiteSpace(suffix)
            ? string.Empty
            : "_" + NonIdentifierCharsRegex().Replace(suffix.Trim(), "_").Trim('_');

        var timestamp = localTime.ToString("yyyyMMdd_HHmmss", CultureInfo.InvariantCulture);
        var maxDbPrefixLength = Math.Max(1, 80 - timestamp.Length - 1 - safeSuffix.Length);
        if (safeDbName.Length > maxDbPrefixLength)
        {
            safeDbName = safeDbName[..maxDbPrefixLength];
        }

        return $"{safeDbName}_{timestamp}{safeSuffix}.bak";
    }

    public static Result<string> ResolveSafeHostPath(string? backupDirectory, string? fileName)
    {
        if (string.IsNullOrWhiteSpace(backupDirectory))
        {
            return Result.Failure<string>(
                Error.Validation("SysOps.InvalidBackupDirectory", "Backup directory must be configured."));
        }

        var fileNameResult = ValidateFileName(fileName);
        if (fileNameResult.IsFailure)
        {
            return fileNameResult;
        }

        var normalizedBaseDir = Path.GetFullPath(backupDirectory.Trim())
            .TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);

        var combinedPath = Path.GetFullPath(Path.Combine(normalizedBaseDir, fileNameResult.Value));
        var comparison = OperatingSystem.IsWindows()
            ? StringComparison.OrdinalIgnoreCase
            : StringComparison.Ordinal;

        var expectedPrefix = normalizedBaseDir + Path.DirectorySeparatorChar;
        if (!combinedPath.StartsWith(expectedPrefix, comparison) ||
            !string.Equals(Path.GetFileName(combinedPath), fileNameResult.Value, StringComparison.Ordinal))
        {
            return Result.Failure<string>(
                Error.Validation("SysOps.PathTraversalBlocked", "Resolved backup path escapes the configured backup directory."));
        }

        return Result.Success(combinedPath);
    }

    public static Result<string> ResolveSafeSqlServerPath(string? sqlServerBackupDirectory, string? fileName)
    {
        if (string.IsNullOrWhiteSpace(sqlServerBackupDirectory))
        {
            return Result.Failure<string>(
                Error.Validation("SysOps.InvalidBackupDirectory", "SQL Server backup directory must be configured."));
        }

        var fileNameResult = ValidateFileName(fileName);
        if (fileNameResult.IsFailure)
        {
            return fileNameResult;
        }

        var trimmedDir = sqlServerBackupDirectory.Trim();
        if (trimmedDir.Contains("..", StringComparison.Ordinal) ||
            trimmedDir.Contains(';', StringComparison.Ordinal) ||
            trimmedDir.Contains('\'', StringComparison.Ordinal) ||
            trimmedDir.Contains('"', StringComparison.Ordinal) ||
            trimmedDir.Contains('\0', StringComparison.Ordinal))
        {
            return Result.Failure<string>(
                Error.Validation("SysOps.InvalidBackupDirectory", "Backup directory contains forbidden characters or traversal sequences."));
        }

        if (trimmedDir.StartsWith('/'))
        {
            if (trimmedDir.Contains('\\', StringComparison.Ordinal))
            {
                return Result.Failure<string>(
                    Error.Validation("SysOps.InvalidBackupDirectory", "POSIX backup directory must not contain backslashes."));
            }

            var segments = trimmedDir.Split('/', StringSplitOptions.RemoveEmptyEntries);
            if (segments.Length == 0 || segments.Any(segment => segment is "." or ".."))
            {
                return Result.Failure<string>(
                    Error.Validation("SysOps.PathTraversalBlocked", "POSIX backup directory contains invalid segments."));
            }

            var normalizedPosixDir = "/" + string.Join('/', segments);
            return Result.Success($"{normalizedPosixDir}/{fileNameResult.Value}");
        }

        return ResolveSafeHostPath(trimmedDir, fileNameResult.Value);
    }

    public static Result<string> ValidateDatabaseIdentifier(string? databaseName)
    {
        if (string.IsNullOrWhiteSpace(databaseName))
        {
            return Result.Failure<string>(
                Error.Validation("SysOps.InvalidDatabaseName", "Target SQL Server database name is missing."));
        }

        var trimmed = databaseName.Trim();
        if (!DatabaseIdentifierRegex().IsMatch(trimmed))
        {
            return Result.Failure<string>(
                Error.Validation("SysOps.InvalidDatabaseName", "Database identifier contains disallowed characters."));
        }

        return Result.Success(trimmed);
    }
}