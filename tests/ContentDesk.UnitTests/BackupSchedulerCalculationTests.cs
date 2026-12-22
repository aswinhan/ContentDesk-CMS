namespace ContentDesk.UnitTests;

public sealed class BackupSchedulerCalculationTests
{
    private sealed class FixedTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => utcNow;
    }

    [Fact]
    public void ComputeNextRunAtUtc_Daily_BeforeRunTimeInIst_Should_ScheduleSameIstDay()
    {
        // 2026-12-21 20:00:00 UTC == 2026-12-22 01:30:00 IST (before 02:00 AM IST)
        var timeProvider = new FixedTimeProvider(new DateTimeOffset(2026, 12, 21, 20, 0, 0, TimeSpan.Zero));
        var nextUtc = BackupScheduleCalculator.ComputeNextRunAtUtc(
            timeProvider.GetUtcNow(),
            BackupFrequency.Daily,
            new TimeOnly(2, 0, 0),
            "Asia/Kolkata",
            null);

        // Expect 2026-12-22 02:00:00 IST == 2026-12-21 20:30:00 UTC
        nextUtc.ShouldBe(new DateTimeOffset(2026, 12, 21, 20, 30, 0, TimeSpan.Zero));
    }

    [Fact]
    public void ComputeNextRunAtUtc_Daily_AfterRunTimeInIst_Should_ScheduleNextIstDay()
    {
        // 2026-12-21 21:00:00 UTC == 2026-12-22 02:30:00 IST (after 02:00 AM IST)
        var timeProvider = new FixedTimeProvider(new DateTimeOffset(2026, 12, 21, 21, 0, 0, TimeSpan.Zero));
        var nextUtc = BackupScheduleCalculator.ComputeNextRunAtUtc(
            timeProvider.GetUtcNow(),
            BackupFrequency.Daily,
            new TimeOnly(2, 0, 0),
            "Asia/Kolkata",
            null);

        // Expect 2026-12-23 02:00:00 IST == 2026-12-22 20:30:00 UTC
        nextUtc.ShouldBe(new DateTimeOffset(2026, 12, 22, 20, 30, 0, TimeSpan.Zero));
    }

    [Fact]
    public void ComputeNextRunAtUtc_Weekly_Should_ScheduleNextMatchingDayAndTimeInIst()
    {
        // Tuesday 2026-12-22 10:00:00 IST == 2026-12-22 04:30:00 UTC
        var tuesdayProvider = new FixedTimeProvider(new DateTimeOffset(2026, 12, 22, 4, 30, 0, TimeSpan.Zero));
        var nextSundayUtc = BackupScheduleCalculator.ComputeNextRunAtUtc(
            tuesdayProvider.GetUtcNow(),
            BackupFrequency.Weekly,
            new TimeOnly(2, 0, 0),
            "Asia/Kolkata",
            DayOfWeek.Sunday);

        // Next Sunday 2026-12-27 02:00:00 IST == 2026-12-26 20:30:00 UTC
        nextSundayUtc.ShouldBe(new DateTimeOffset(2026, 12, 26, 20, 30, 0, TimeSpan.Zero));

        // On Sunday 2026-12-27 03:00:00 IST == 2026-12-26 21:30:00 UTC -> Next week 2027-01-03 02:00:00 IST
        var sundayAfterProvider = new FixedTimeProvider(new DateTimeOffset(2026, 12, 26, 21, 30, 0, TimeSpan.Zero));
        var followingSundayUtc = BackupScheduleCalculator.ComputeNextRunAtUtc(
            sundayAfterProvider.GetUtcNow(),
            BackupFrequency.Weekly,
            new TimeOnly(2, 0, 0),
            "Asia/Kolkata",
            DayOfWeek.Sunday);

        followingSundayUtc.ShouldBe(new DateTimeOffset(2027, 1, 2, 20, 30, 0, TimeSpan.Zero));
    }

    [Fact]
    public void SelectCandidatesToPrune_Should_RetainNewestRetentionCountAndPruneOldest()
    {
        var baseTime = new DateTimeOffset(2026, 12, 1, 2, 0, 0, TimeSpan.Zero);
        var candidates = Enumerable.Range(1, 10)
            .Select(day => new PrunableBackupCandidate(
                Guid.Parse($"90000000-0000-0000-0000-{day:D12}"),
                $"ContentDeskDb_202612{day:D2}_020000.bak",
                baseTime.AddDays(day)))
            .ToArray();

        var toPrune = BackupScheduleCalculator.SelectCandidatesToPrune(candidates, retentionCount: 7);

        toPrune.Count.ShouldBe(3);
        toPrune.Select(c => c.FileName).ShouldBe(
        [
            "ContentDeskDb_20261203_020000.bak",
            "ContentDeskDb_20261202_020000.bak",
            "ContentDeskDb_20261201_020000.bak"
        ]);
    }
}