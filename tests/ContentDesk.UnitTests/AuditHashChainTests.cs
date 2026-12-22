namespace ContentDesk.UnitTests;

public sealed class AuditHashChainTests
{
    [Fact]
    public void BuildAndRedactDiff_Should_RedactSensitiveKeysRecursively()
    {
        var payload = new JsonObject
        {
            ["password"] = "SuperSecret123!",
            ["apiKey"] = "cd_live_98765",
            ["nested"] = new JsonObject
            {
                ["refreshToken"] = "rt_abc",
                ["clientSecret"] = "sec_xyz",
                ["safeField"] = "kept-intact"
            },
            ["items"] = new JsonArray
            {
                new JsonObject
                {
                    ["bearerToken"] = "tok_111",
                    ["locale"] = "de-DE"
                }
            }
        };

        var redactedJson = AuditHashChainCalculator.BuildAndRedactDiff(
            "user.auth",
            "before",
            "after",
            payload);

        redactedJson.ShouldNotContain("SuperSecret123!");
        redactedJson.ShouldNotContain("cd_live_98765");
        redactedJson.ShouldNotContain("rt_abc");
        redactedJson.ShouldNotContain("sec_xyz");
        redactedJson.ShouldNotContain("tok_111");
        redactedJson.ShouldContain("[REDACTED]");
        redactedJson.ShouldContain("kept-intact");
        redactedJson.ShouldContain("de-DE");
    }

    [Fact]
    public void HashChain_Should_LinkFromGenesis_And_DetectExactTamperedSequenceNumber()
    {
        var t0 = new DateTimeOffset(2026, 12, 21, 10, 0, 0, TimeSpan.Zero);
        var projectId = Guid.NewGuid();
        var envId = Guid.NewGuid();

        var entry1 = AuditLogEntry.Create(
            Guid.NewGuid(), t0, Guid.NewGuid(), "aswin.rajan@in.abb.com", "Aswin Rajan",
            AuditActorRoleType.Human, projectId, "Zelda", envId, "prod-v2", null,
            "PROD_ALIAS_SWITCH", "alias.active_production", "corr-1", "Release v2",
            AuditHashChainCalculator.BuildAndRedactDiff("alias", "prod-v1", "prod-v2", null),
            AuditHashChainCalculator.GenesisHash);
        entry1.SealHash(1);

        var entry2 = AuditLogEntry.Create(
            Guid.NewGuid(), t0.AddMinutes(1), Guid.NewGuid(), "john.doe@in.abb.com", "John Doe",
            AuditActorRoleType.Human, projectId, "Zelda", envId, "dev", null,
            "CONTAINER_CREATE", "container.new", "corr-2", null,
            AuditHashChainCalculator.BuildAndRedactDiff("container", "—", "new", null),
            entry1.CurrentHash);
        entry2.SealHash(2);

        var entry3 = AuditLogEntry.Create(
            Guid.NewGuid(), t0.AddMinutes(2), Guid.NewGuid(), "fyodor.dostoevsky@in.abb.com", "Fyodor Dostoevsky",
            AuditActorRoleType.Human, projectId, "Zelda", envId, "stage", null,
            "LQA_APPROVE", "wizard.hint", "corr-3", null,
            AuditHashChainCalculator.BuildAndRedactDiff("wizard.hint", "draft", "approved", null),
            entry2.CurrentHash);
        entry3.SealHash(3);

        entry1.PreviousHash.ShouldBe(new string('0', 64));
        entry1.CurrentHash.Length.ShouldBe(64);
        entry2.PreviousHash.ShouldBe(entry1.CurrentHash);
        entry3.PreviousHash.ShouldBe(entry2.CurrentHash);

        entry1.ComputeExpectedHash().ShouldBe(entry1.CurrentHash);
        entry2.ComputeExpectedHash().ShouldBe(entry2.CurrentHash);
        entry3.ComputeExpectedHash().ShouldBe(entry3.CurrentHash);

        // Simulate tampering on entry 2's timestamp/payload
        var tamperedEntry2 = AuditLogEntry.Create(
            entry2.EventId, entry2.OccurredAtUtc, entry2.ActorUserId, entry2.ActorEmail, entry2.ActorName,
            entry2.ActorType, entry2.ProjectId, entry2.ProjectName, entry2.EnvironmentId, entry2.EnvironmentName,
            entry2.ContainerId, entry2.ActionType, entry2.TargetKey, entry2.CorrelationId, "TAMPERED_REASON",
            entry2.BeforeAfterDiff, entry2.PreviousHash);

        var chain = new[] { entry1, tamperedEntry2, entry3 };
        var expectedPrev = AuditHashChainCalculator.GenesisHash;
        long? firstTampered = null;

        foreach (var item in chain)
        {
            var seq = item == tamperedEntry2 ? 2L : item.SequenceNumber;
            var recomputed = AuditHashChainCalculator.ComputeEntryHash(
                item.PreviousHash, seq, item.EventId, item.OccurredAtUtc, item.ActorEmail,
                item.ActorType, item.ProjectId, item.EnvironmentId, item.ActionType,
                item.CorrelationId, item.MandatoryReason, item.BeforeAfterDiff);

            var storedHash = item == tamperedEntry2 ? entry2.CurrentHash : item.CurrentHash;
            if (item.PreviousHash != expectedPrev || storedHash != recomputed)
            {
                firstTampered = seq;
                break;
            }

            expectedPrev = storedHash;
        }

        firstTampered.ShouldBe(2L);
    }
}