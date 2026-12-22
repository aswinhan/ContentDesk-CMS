namespace Modules.SystemOperations.Domain.Services;

public sealed record PrunableBackupCandidate(
    Guid Id,
    string FileName,
    DateTimeOffset CreatedAtUtc);

public static class BackupScheduleCalculator
{
    public static TimeZoneInfo ResolveTimeZone(string? timeZoneId)
    {
        var candidate = string.IsNullOrWhiteSpace(timeZoneId) ? "Asia/Kolkata" : timeZoneId.Trim();

        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById(candidate);
        }
        catch (TimeZoneNotFoundException) when (string.Equals(candidate, "Asia/Kolkata", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById("India Standard Time");
            }
            catch (TimeZoneNotFoundException)
            {
                return TimeZoneInfo.Utc;
            }
        }
        catch (TimeZoneNotFoundException)
        {
            return TimeZoneInfo.Utc;
        }
    }

    public static DateTimeOffset ComputeNextRunAtUtc(
        DateTimeOffset utcNow,
        Entities.BackupFrequency frequency,
        TimeOnly runTimeLocal,
        string? timeZoneId,
        DayOfWeek? targetDayOfWeek)
    {
        var timeZone = ResolveTimeZone(timeZoneId);
        var utcInstant = utcNow.ToUniversalTime().UtcDateTime;
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(utcInstant, timeZone);

        var candidateLocal = frequency switch
        {
            Entities.BackupFrequency.Weekly => ComputeWeeklyLocalCandidate(localNow, runTimeLocal, targetDayOfWeek ?? DayOfWeek.Sunday),
            _ => ComputeDailyLocalCandidate(localNow, runTimeLocal)
        };

        if (timeZone.IsInvalidTime(candidateLocal))
        {
            candidateLocal = candidateLocal.AddHours(1);
        }

        var offset = timeZone.GetUtcOffset(candidateLocal);
        var nextUtc = new DateTimeOffset(candidateLocal, offset).ToUniversalTime();
        return nextUtc;
    }

    private static DateTime ComputeDailyLocalCandidate(DateTime localNow, TimeOnly runTimeLocal)
    {
        var todayCandidate = localNow.Date.Add(runTimeLocal.ToTimeSpan());
        return todayCandidate <= localNow ? todayCandidate.AddDays(1) : todayCandidate;
    }

    private static DateTime ComputeWeeklyLocalCandidate(DateTime localNow, TimeOnly runTimeLocal, DayOfWeek targetDay)
    {
        var daysAhead = ((int)targetDay - (int)localNow.DayOfWeek + 7) % 7;
        var candidate = localNow.Date.AddDays(daysAhead).Add(runTimeLocal.ToTimeSpan());
        return candidate <= localNow ? candidate.AddDays(7) : candidate;
    }

    public static IReadOnlyList<PrunableBackupCandidate> SelectCandidatesToPrune(
        IEnumerable<PrunableBackupCandidate> automatedBackups,
        int retentionCount)
    {
        ArgumentNullException.ThrowIfNull(automatedBackups);

        var safeRetention = Math.Max(1, retentionCount);
        return automatedBackups
            .OrderByDescending(item => item.CreatedAtUtc)
            .ThenBy(item => item.Id)
            .Skip(safeRetention)
            .ToArray();
    }

    public static bool TryParseRunTime(string? rawRunTime, out TimeOnly parsedTime)
    {
        if (string.IsNullOrWhiteSpace(rawRunTime))
        {
            parsedTime = new TimeOnly(2, 0, 0);
            return false;
        }

        var trimmed = rawRunTime.Trim();
        string[] formats =
        [
            "hh:mm tt",
            "h:mm tt",
            "HH:mm:ss",
            "HH:mm",
            "H:mm:ss",
            "H:mm"
        ];

        if (TimeOnly.TryParseExact(trimmed, formats, CultureInfo.InvariantCulture, DateTimeStyles.AllowWhiteSpaces, out parsedTime))
        {
            return true;
        }

        return TimeOnly.TryParse(trimmed, CultureInfo.InvariantCulture, out parsedTime);
    }

    public static string FormatRunTimeIst(TimeOnly runTimeLocal) =>
        runTimeLocal.ToString("hh:mm tt", CultureInfo.InvariantCulture);

    public static bool TryParseDayOfWeek(string? rawDayOfWeek, out DayOfWeek parsedDay)
    {
        if (string.IsNullOrWhiteSpace(rawDayOfWeek))
        {
            parsedDay = DayOfWeek.Sunday;
            return false;
        }

        return Enum.TryParse(rawDayOfWeek.Trim(), ignoreCase: true, out parsedDay);
    }
}