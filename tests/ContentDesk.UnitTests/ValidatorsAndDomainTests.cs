namespace ContentDesk.UnitTests;

public sealed class ValidatorsAndDomainTests
{
    [Fact]
    public void SignUpValidator_Should_EnforceCorporatePasswordComplexity()
    {
        var validator = new SignUpValidator();

        var weakResult = validator.Validate(new SignUpCommand("A B", "user@in.abb.com", "weak"));
        weakResult.IsValid.ShouldBeFalse();
        weakResult.Errors.ShouldContain(err => err.PropertyName == nameof(SignUpCommand.Password));

        var strongResult = validator.Validate(new SignUpCommand("Jane Engineer", "jane.engineer@in.abb.com", "AbbStrong#2026!"));
        strongResult.IsValid.ShouldBeTrue();
    }

    [Fact]
    public void ProductionAliasValidators_Should_RequireMandatoryReason()
    {
        var switchValidator = new SwitchProductionAliasValidator();
        var rollbackValidator = new RollbackProductionAliasValidator();

        switchValidator.Validate(new SwitchProductionAliasCommand(Guid.NewGuid(), Guid.NewGuid(), "")).IsValid.ShouldBeFalse();
        switchValidator.Validate(new SwitchProductionAliasCommand(Guid.NewGuid(), Guid.NewGuid(), "short")).IsValid.ShouldBeFalse();
        switchValidator.Validate(new SwitchProductionAliasCommand(Guid.NewGuid(), Guid.NewGuid(), "Release v2.4 after LQA")).IsValid.ShouldBeTrue();

        rollbackValidator.Validate(new RollbackProductionAliasCommand(Guid.NewGuid(), Guid.NewGuid(), "   ")).IsValid.ShouldBeFalse();
        rollbackValidator.Validate(new RollbackProductionAliasCommand(Guid.NewGuid(), Guid.NewGuid(), "Rollback hotfix regression")).IsValid.ShouldBeTrue();
    }

    [Fact]
    public void CreateOrCloneEnvironmentValidator_Should_DistinguishEmptyVsClone()
    {
        var validator = new CreateOrCloneEnvironmentValidator();
        var projectId = Guid.NewGuid();
        var sourceEnvId = Guid.NewGuid();

        validator.Validate(new CreateOrCloneEnvironmentCommand(projectId, "qa-empty", false, null, null)).IsValid.ShouldBeTrue();
        validator.Validate(new CreateOrCloneEnvironmentCommand(projectId, "qa-empty", false, sourceEnvId, null)).IsValid.ShouldBeFalse();
        validator.Validate(new CreateOrCloneEnvironmentCommand(projectId, "qa-clone", true, null, null)).IsValid.ShouldBeFalse();
        validator.Validate(new CreateOrCloneEnvironmentCommand(projectId, "qa-clone", true, sourceEnvId, "Snapshot")).IsValid.ShouldBeTrue();
    }

    [Fact]
    public void SupportedLocaleAndValidator_Should_EnforceEnUsMandatoryBaseLock()
    {
        Should.Throw<ArgumentException>(() =>
            SupportedLocale.Create("de-DE", "German", isMandatoryBase: true, ["en-US"], isActive: true));

        var enUs = SupportedLocale.Create("en-US", "English (US)", isMandatoryBase: true, ["de-DE"], isActive: false);
        enUs.IsMandatoryBase.ShouldBeTrue();
        enUs.IsActive.ShouldBeTrue();
        enUs.GetFallbackChain().ShouldBeEmpty();

        enUs.Update("Changed", isActive: false, fallbackChain: ["fr-FR"]);
        enUs.IsActive.ShouldBeTrue();
        enUs.DisplayName.ShouldBe("English (US)");

        var replaceValidator = new ReplaceAdminLocalesValidator();
        replaceValidator.Validate(new ReplaceAdminLocalesCommand(
        [
            new SupportedLocaleInputDto("de-DE", "German", ["en-US"], true)
        ])).IsValid.ShouldBeFalse();

        replaceValidator.Validate(new ReplaceAdminLocalesCommand(
        [
            new SupportedLocaleInputDto("en-US", "English (US)", [], true),
            new SupportedLocaleInputDto("de-DE", "German", ["en-US"], true)
        ])).IsValid.ShouldBeTrue();
    }

    [Fact]
    public void UserAccount_Should_ApplyProgressiveLockout_And_ClearOnSuccess()
    {
        var t0 = new DateTimeOffset(2026, 12, 21, 12, 0, 0, TimeSpan.Zero);
        var user = UserAccount.Create(
            Guid.NewGuid(), "john.doe@in.abb.com", "John Doe", "hash", Guid.NewGuid(),
            false, false, AccountStatus.Active, t0);

        user.RecordFailedLogin(t0);
        user.RecordFailedLogin(t0);
        user.IsLockedOutAt(t0).ShouldBeFalse();

        user.RecordFailedLogin(t0);
        user.IsLockedOutAt(t0.AddSeconds(30)).ShouldBeTrue();

        user.RecordFailedLogin(t0);
        user.RecordFailedLogin(t0);
        user.AccountStatus.ShouldBe(AccountStatus.Locked);
        user.IsLockedOutAt(t0.AddMinutes(10)).ShouldBeTrue();

        user.RecordSuccessfulLogin(t0.AddMinutes(20));
        user.AccountStatus.ShouldBe(AccountStatus.Active);
        user.FailedLoginCount.ShouldBe(0);
    }

    [Fact]
    public void UpdateAiProviderValidator_Should_AcceptStandardTone_And_RejectOversizedStrings()
    {
        var validator = new Modules.LocalizationAi.Features.AdminAiProvider.UpdateAiProviderValidator();

        var valid = new Modules.LocalizationAi.Features.AdminAiProvider.UpdateAiProviderCommand(
            new Modules.LocalizationAi.Features.Abstractions.UpdateAiProviderRequest(
                "Ollama Local",
                "qwen2.5-coder:7b",
                "http://localhost:11434",
                null,
                "0.15",
                "Formal Technical (ABB Standard)",
                true,
                true));
        validator.Validate(valid).IsValid.ShouldBeTrue();

        var oversizedTone = new Modules.LocalizationAi.Features.AdminAiProvider.UpdateAiProviderCommand(
            new Modules.LocalizationAi.Features.Abstractions.UpdateAiProviderRequest(
                "Ollama Local",
                "qwen2.5-coder:7b",
                "http://localhost:11434",
                null,
                "0.15",
                new string('A', 101),
                true,
                true));
        var toneResult = validator.Validate(oversizedTone);
        toneResult.IsValid.ShouldBeFalse();
        toneResult.Errors.ShouldContain(err => err.PropertyName.Contains("RegisterTone", StringComparison.Ordinal));
    }
}