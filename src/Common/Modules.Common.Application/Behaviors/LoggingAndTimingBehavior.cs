namespace Modules.Common.Application.Behaviors;

internal static partial class LoggingAndTimingMessages
{
    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Handling {RequestName} (CorrelationId: {CorrelationId})")]
    public static partial void LogHandling(ILogger logger, string requestName, string correlationId);

    [LoggerMessage(
        Level = LogLevel.Warning,
        Message = "Slow handler detected for {RequestName} completed in {ElapsedMs:F1}ms (CorrelationId: {CorrelationId})")]
    public static partial void LogSlowHandler(ILogger logger, string requestName, double elapsedMs, string correlationId);

    [LoggerMessage(
        Level = LogLevel.Warning,
        Message = "Request {RequestName} failed with {ErrorCode} ({ErrorType}) in {ElapsedMs:F1}ms (CorrelationId: {CorrelationId})")]
    public static partial void LogFailedHandler(
        ILogger logger,
        string requestName,
        string errorCode,
        ErrorType errorType,
        double elapsedMs,
        string correlationId);

    [LoggerMessage(
        Level = LogLevel.Information,
        Message = "Handled {RequestName} in {ElapsedMs:F1}ms (CorrelationId: {CorrelationId})")]
    public static partial void LogHandled(ILogger logger, string requestName, double elapsedMs, string correlationId);
}

public sealed class LoggingAndTimingBehavior<TRequest, TResponse>(
    ILogger<LoggingAndTimingBehavior<TRequest, TResponse>> logger,
    ICurrentUserContext currentUserContext)
    : IPipelineBehavior<TRequest, TResponse>
    where TRequest : IRequest<TResponse>
{
    private const double SlowHandlerThresholdMs = 500.0;

    public async Task<Result<TResponse>> Handle(
        TRequest request,
        RequestHandlerDelegate<TResponse> nextHandler,
        CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(nextHandler);

        var requestName = typeof(TRequest).Name;
        var correlationId = currentUserContext.CorrelationId ?? "none";

        LoggingAndTimingMessages.LogHandling(logger, requestName, correlationId);

        var startTimestamp = Stopwatch.GetTimestamp();
        var result = await nextHandler();
        var elapsedMs = Stopwatch.GetElapsedTime(startTimestamp).TotalMilliseconds;

        if (elapsedMs > SlowHandlerThresholdMs)
        {
            LoggingAndTimingMessages.LogSlowHandler(logger, requestName, elapsedMs, correlationId);
        }

        if (result.IsFailure)
        {
            LoggingAndTimingMessages.LogFailedHandler(
                logger,
                requestName,
                result.Error.Code,
                result.Error.Type,
                elapsedMs,
                correlationId);
        }
        else
        {
            LoggingAndTimingMessages.LogHandled(logger, requestName, elapsedMs, correlationId);
        }

        return result;
    }
}
