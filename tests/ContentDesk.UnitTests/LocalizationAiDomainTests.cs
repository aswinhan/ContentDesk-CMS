namespace ContentDesk.UnitTests;

public sealed class LocalizationAiDomainTests
{
    [Fact]
    public void AhoCorasick_Should_EnforceWordBoundaries_GreekSymbolAdjacency_And_OverridePrecedence()
    {
        var rules = new[]
        {
            new GlossaryRuleSpec(Guid.NewGuid(), "Drive", GlossaryRuleType.ApprovedEquivalent, false, "Antrieb", null),
            new GlossaryRuleSpec(Guid.NewGuid(), "Drive Sizing", GlossaryRuleType.ApprovedEquivalent, false, "Antriebsauslegung", null),
            new GlossaryRuleSpec(Guid.NewGuid(), "Drive Sizing", GlossaryRuleType.ApprovedEquivalent, true, "Zelda-Antriebsdimensionierung", null),
            new GlossaryRuleSpec(Guid.NewGuid(), "Zelda", GlossaryRuleType.NonTranslatable, false, "Zelda", null),
            new GlossaryRuleSpec(Guid.NewGuid(), "ΔT", GlossaryRuleType.ProtectedSymbol, false, null, null),
            new GlossaryRuleSpec(Guid.NewGuid(), "Cheap", GlossaryRuleType.Forbidden, false, null, "Entry")
        };

        var matcher = new AhoCorasickGlossaryMatcher(rules);

        // "Drive" must NOT match inside "Overdrive"
        var overdriveMatch = matcher.Match("Overdrive mode active.");
        overdriveMatch.Hits.ShouldBeEmpty();

        // "Drive Sizing" ProjectOverride beats Global and beats shorter "Drive"; "ΔT" matches adjacent to "2ΔT"
        var complexMatch = matcher.Match("Zelda Drive Sizing keeps 2ΔT safe; avoid Cheap parts.");
        complexMatch.NonTranslatableSpans.ShouldContain("Zelda");
        complexMatch.NonTranslatableSpans.ShouldContain("ΔT");
        complexMatch.ApprovedEquivalents.ShouldContain(("Drive Sizing", "Zelda-Antriebsdimensionierung"));
        complexMatch.ApprovedEquivalents.ShouldNotContain(("Drive", "Antrieb"));
        complexMatch.ForbiddenTerms.ShouldContain("Cheap");
    }

    [Fact]
    public void SpanTokenMasker_Should_MaskInPrecedenceOrder_And_RestoreLosslessly()
    {
        const string source = "<p>Zelda flux λ = 2π · {inertia} in <strong>40°C</strong>.</p>";
        var masked = SpanTokenMasker.Mask(source, isHtml: true, nonTranslatableTerms: ["Zelda"]);

        masked.MaskedText.ShouldNotContain("<p>");
        masked.MaskedText.ShouldNotContain("{inertia}");
        masked.MaskedText.ShouldNotContain("Zelda");
        masked.MaskedText.ShouldNotContain("λ");
        masked.MaskedText.ShouldNotContain("π");
        masked.MaskedText.ShouldNotContain("°");
        masked.MaskedText.ShouldContain("[T0]");
        SpanTokenMasker.HasResidualUnmaskMarkers(masked.MaskedText).ShouldBeTrue();

        var unmasked = masked.Unmask(masked.MaskedText);
        unmasked.ShouldBe(source);
        SpanTokenMasker.HasResidualUnmaskMarkers(unmasked).ShouldBeFalse();
    }
}
