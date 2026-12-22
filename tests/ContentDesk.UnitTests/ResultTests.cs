namespace ContentDesk.UnitTests;

public sealed class ResultTests
{
    [Fact]
    public void Success_Result_Should_ExposeValueAndInvokeOnSuccess()
    {
        var result = Result.Success(42);

        result.IsSuccess.ShouldBeTrue();
        result.IsFailure.ShouldBeFalse();
        result.Value.ShouldBe(42);

        var matched = result.Match(value => $"ok:{value}", error => $"err:{error.Code}");
        matched.ShouldBe("ok:42");
    }

    [Fact]
    public void Failure_Result_Should_ThrowOnValueAccessAndInvokeOnFailure()
    {
        var error = Error.NotFound("Item.NotFound", "Item was not found.");
        Result<string> result = error;

        result.IsFailure.ShouldBeTrue();
        Should.Throw<InvalidOperationException>(() => _ = result.Value);

        var matched = result.Match(value => value, err => err.Code);
        matched.ShouldBe("Item.NotFound");
    }
}
