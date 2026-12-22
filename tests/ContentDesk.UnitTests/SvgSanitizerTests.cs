namespace ContentDesk.UnitTests;

public sealed class SvgSanitizerTests
{
    [Fact]
    public void ValidateAndSanitize_Should_RejectNonSvgFilesAndContentTypes()
    {
        var pngResult = SvgSanitizerService.ValidateAndSanitize("<svg></svg>", "diagram.png", "image/png");
        pngResult.IsFailure.ShouldBeTrue();
        pngResult.Error.Code.ShouldBe("Catalog.InvalidSvgExtension");

        var pdfResult = SvgSanitizerService.ValidateAndSanitize("<svg></svg>", "diagram.svg", "application/pdf");
        pdfResult.IsFailure.ShouldBeTrue();
        pdfResult.Error.Code.ShouldBe("Catalog.InvalidSvgContentType");

        var octetResult = SvgSanitizerService.ValidateAndSanitize(
            "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 10 10\"><rect width=\"10\" height=\"10\"/></svg>",
            "wiring_en_us.svg",
            "application/octet-stream");
        octetResult.IsSuccess.ShouldBeTrue();
        octetResult.Value.Sha256Checksum.Length.ShouldBe(64);
    }

    [Fact]
    public void ValidateAndSanitize_Should_BlockXxeDocTypeEntityInjection()
    {
        const string xxePayload = """
            <?xml version="1.0" encoding="utf-8"?>
            <!DOCTYPE svg [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
              <text x="10" y="20">&xxe;</text>
            </svg>
            """;

        var result = SvgSanitizerService.ValidateAndSanitize(xxePayload, "evil.svg", "image/svg+xml");
        result.IsFailure.ShouldBeTrue();
        result.Error.Code.ShouldBe("Catalog.UnsafeOrMalformedSvg");
    }

    [Fact]
    public void ValidateAndSanitize_Should_StripDangerousScriptsForeignObjectEventsAndComputeSha256()
    {
        const string dirtySvg = """
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" onload="alert(1)">
              <script>fetch('https://evil.test')</script>
              <foreignObject><iframe src="javascript:alert(2)"></iframe></foreignObject>
              <circle cx="50" cy="50" r="20" stroke="#E0000D" onclick="steal()" />
              <a href="javascript:alert(3)"><text x="10" y="20">Motor</text></a>
            </svg>
            """;

        var result = SvgSanitizerService.ValidateAndSanitize(dirtySvg, "motor.svg", "image/svg+xml");
        result.IsSuccess.ShouldBeTrue();

        var sanitized = result.Value.SanitizedXml;
        sanitized.ShouldContain("<svg");
        sanitized.ShouldContain("<circle");
        sanitized.ShouldNotContain("<script", Case.Insensitive);
        sanitized.ShouldNotContain("foreignObject", Case.Insensitive);
        sanitized.ShouldNotContain("onload", Case.Insensitive);
        sanitized.ShouldNotContain("onclick", Case.Insensitive);
        sanitized.ShouldNotContain("javascript:", Case.Insensitive);

        result.Value.Sha256Checksum.Length.ShouldBe(64);
        result.Value.Sha256Checksum.ShouldBe(CatalogHashHelper.ComputeSha256Hex(sanitized));
        result.Value.ByteSize.ShouldBeGreaterThan(0);
    }
}
