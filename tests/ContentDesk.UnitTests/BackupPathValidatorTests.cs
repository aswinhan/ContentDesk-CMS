namespace ContentDesk.UnitTests;

public sealed class BackupPathValidatorTests
{
    [Theory]
    [InlineData("ContentDeskDb_20261222_020000.bak")]
    [InlineData("ContentDeskDb_20261218_pre-release_01.bak")]
    [InlineData("a.bak")]
    public void ValidateFileName_Should_AcceptValidFilenames(string fileName)
    {
        var result = BackupPathValidator.ValidateFileName(fileName);

        result.IsSuccess.ShouldBeTrue();
        result.Value.ShouldBe(fileName);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("../evil.bak")]
    [InlineData("..\\evil.bak")]
    [InlineData("a/b.bak")]
    [InlineData("a\\b.bak")]
    [InlineData("C:\\evil.bak")]
    [InlineData("file.sql")]
    [InlineData("name;DROP.bak")]
    [InlineData("name'quote.bak")]
    [InlineData("bad name.bak")]
    public void ValidateFileName_Should_RejectTraversalAndDisallowedCharacters(string? fileName)
    {
        var result = BackupPathValidator.ValidateFileName(fileName);

        result.IsFailure.ShouldBeTrue();
        result.Error.Type.ShouldBe(ErrorType.Validation);
    }

    [Fact]
    public void ValidateFileName_Should_RejectFilenamesExceeding80CharStem()
    {
        var maxValid = new string('a', 80) + ".bak";
        var tooLong = new string('a', 81) + ".bak";

        BackupPathValidator.ValidateFileName(maxValid).IsSuccess.ShouldBeTrue();
        BackupPathValidator.ValidateFileName(tooLong).IsFailure.ShouldBeTrue();
    }

    [Fact]
    public void ResolveSafeHostPath_Should_StayInsideBackupDirectory()
    {
        var baseDir = Path.Combine(Path.GetTempPath(), "cd-test-backups");
        var result = BackupPathValidator.ResolveSafeHostPath(baseDir, "ContentDeskDb_20261222_020000.bak");

        result.IsSuccess.ShouldBeTrue();
        var normalizedBase = Path.GetFullPath(baseDir).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar;
        result.Value.ShouldStartWith(normalizedBase);
        Path.GetFileName(result.Value).ShouldBe("ContentDeskDb_20261222_020000.bak");
    }

    [Fact]
    public void ResolveSafeSqlServerPath_Should_HandleLinuxContainerPosixPathOnAnyOs()
    {
        var result = BackupPathValidator.ResolveSafeSqlServerPath(
            "/var/opt/mssql/backup/",
            "ContentDeskDb_20261222_020000.bak");

        result.IsSuccess.ShouldBeTrue();
        result.Value.ShouldBe("/var/opt/mssql/backup/ContentDeskDb_20261222_020000.bak");

        BackupPathValidator.ResolveSafeSqlServerPath("/var/opt/../etc", "evil.bak").IsFailure.ShouldBeTrue();
        BackupPathValidator.ResolveSafeSqlServerPath("/var/opt/mssql/backup", "../evil.bak").IsFailure.ShouldBeTrue();
    }

    [Fact]
    public void ValidateDatabaseIdentifier_Should_RejectSqlInjectionCharacters()
    {
        BackupPathValidator.ValidateDatabaseIdentifier("ContentDeskDb").IsSuccess.ShouldBeTrue();
        BackupPathValidator.ValidateDatabaseIdentifier("ContentDeskDb]; DROP TABLE X;--").IsFailure.ShouldBeTrue();
    }
}