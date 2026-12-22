namespace ContentDesk.UnitTests;

public sealed class DeterministicRuleQaTests
{
    private readonly DeterministicRuleQaService _service = new();

    [Fact]
    public void Evaluate_Should_EnforceGreekAndMathSymbolMultisetParity_AsBlockingError()
    {
        var source = "Calculate rotor flux λ = 2π · {inertia}, ΔT ≤ 40°C, impedance ≥ 18Ω.";
        var validTarget = "Rotorfluss λ = 2π · {inertia}, ΔT ≤ 40°C, Impedanz ≥ 18Ω berechnen.";
        var missingLambdaTarget = "Calcular flujo lambda = 2π · {inertia}, ΔT ≤ 40°C, impedancia ≥ 18Ω.";

        _service.Evaluate(new RuleQaEvaluationRequest(source, validTarget))
            .ShouldNotContain(f => f.Severity == RuleQaSeverity.Error);

        var flags = _service.Evaluate(new RuleQaEvaluationRequest(source, missingLambdaTarget));
        flags.ShouldContain(f =>
            f.Code == RuleQaCode.MissingProtectedSymbol &&
            f.Severity == RuleQaSeverity.Error &&
            f.Token == "λ");
    }

    [Fact]
    public void Evaluate_Should_EnforcePlaceholderParity_AsBlockingError()
    {
        var source = "Hello {{name}}, torque {inertia} at {0:F2} and %d steps.";
        var brokenTarget = "Hallo {{name}}, Drehmoment {wrong_var} bei {0:F2} und %d Schritten.";

        var flags = _service.Evaluate(new RuleQaEvaluationRequest(source, brokenTarget));
        flags.ShouldContain(f => f.Code == RuleQaCode.BrokenPlaceholder && f.Severity == RuleQaSeverity.Error && f.Token == "{inertia}");
        flags.ShouldContain(f => f.Code == RuleQaCode.BrokenPlaceholder && f.Severity == RuleQaSeverity.Error && f.Token == "{wrong_var}");
    }

    [Fact]
    public void Evaluate_Should_DetectHtmlTagStackAndHrefMismatch_AsBlockingError()
    {
        var source = "<p>Read <a href=\"https://abb.com/manual\">drive manual</a> carefully.</p>";
        var mismatchedTagTarget = "<p>Lesen Sie <strong>das Handbuch</a>.</p>";
        var mismatchedHrefTarget = "<p>Lesen Sie <a href=\"https://evil.example/phish\">das Handbuch</a>.</p>";

        _service.Evaluate(new RuleQaEvaluationRequest(source, mismatchedTagTarget, IsHtml: true))
            .ShouldContain(f => f.Code == RuleQaCode.HtmlTagMismatch && f.Severity == RuleQaSeverity.Error);

        _service.Evaluate(new RuleQaEvaluationRequest(source, mismatchedHrefTarget, IsHtml: true))
            .ShouldContain(f => f.Code == RuleQaCode.HtmlTagMismatch && f.Severity == RuleQaSeverity.Error);
    }

    [Fact]
    public void Evaluate_Should_TreatMaxLengthExceededAndNumericChange_AsWarningsNeverBlocking()
    {
        var source = "Max ambient 40°C at 400V per IEC 60034-30-1.";
        var target = "Maximale Umgebungstemperatur 45°C bei 400V nach IEC 60034-30-1 überschritten.";

        var flags = _service.Evaluate(new RuleQaEvaluationRequest(source, target, IsHtml: false, MaxCharacterLimit: 30));

        flags.ShouldContain(f => f.Code == RuleQaCode.MaxLengthExceeded && f.Severity == RuleQaSeverity.Warning);
        flags.ShouldContain(f => f.Code == RuleQaCode.NumericValueChanged && f.Severity == RuleQaSeverity.Warning);
        flags.ShouldNotContain(f => f.Severity == RuleQaSeverity.Error);
    }

    [Fact]
    public void Evaluate_Should_FlagForbiddenAndMissingApprovedGlossaryTerms()
    {
        var flags = _service.Evaluate(new RuleQaEvaluationRequest(
            "Configure ABB Drive.",
            "Konfigurieren Sie LegacyMotor.",
            ForbiddenTerms: ["LegacyMotor"],
            RequiredApprovedTerms: ["ABB Drive"]));

        flags.ShouldContain(f => f.Code == RuleQaCode.ForbiddenGlossaryTerm && f.Severity == RuleQaSeverity.Error);
        flags.ShouldContain(f => f.Code == RuleQaCode.ApprovedGlossaryMissing && f.Severity == RuleQaSeverity.Error);
    }
}
