namespace Modules.LocalizationAi.Infrastructure.Services;

internal sealed class BatchAiJobChannel
{
    private readonly Channel<BatchAiJobMessage> _channel = Channel.CreateBounded<BatchAiJobMessage>(
        new BoundedChannelOptions(256)
        {
            FullMode = BoundedChannelFullMode.Wait,
            SingleReader = true,
            SingleWriter = false
        });

    public ValueTask WriteAsync(BatchAiJobMessage message, CancellationToken cancellationToken) =>
        _channel.Writer.WriteAsync(message, cancellationToken);

    public IAsyncEnumerable<BatchAiJobMessage> ReadAllAsync(CancellationToken cancellationToken) =>
        _channel.Reader.ReadAllAsync(cancellationToken);
}

internal sealed partial class BatchAiBackgroundWorker(
    BatchAiJobChannel jobChannel,
    IServiceScopeFactory serviceScopeFactory,
    IAsyncJobTracker jobTracker,
    ILogger<BatchAiBackgroundWorker> logger) : BackgroundService
{
    [LoggerMessage(Level = LogLevel.Error, Message = "Batch AI job {JobId} failed during execution.")]
    private static partial void LogJobFailed(ILogger logger, Exception exception, string jobId);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var message in jobChannel.ReadAllAsync(stoppingToken))
        {
            try
            {
                await using var scope = serviceScopeFactory.CreateAsyncScope();
                var pipeline = scope.ServiceProvider.GetRequiredService<FiveStageTranslationPipeline>();
                await pipeline.ExecuteAsync(message, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                LogJobFailed(logger, ex, message.JobId);
                await jobTracker.MarkFailedAsync(
                    message.JobId,
                    "AI provider error — batch aborted cleanly without model fallback.",
                    ex.Message,
                    CancellationToken.None);
            }
        }
    }
}
