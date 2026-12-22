namespace Modules.Delivery.Infrastructure.Services;

public sealed record WebhookDispatchMessage(
    string EventType,
    Guid ProjectId,
    Guid EnvironmentId,
    Guid? ContainerId,
    string TargetKey,
    string Summary,
    DateTimeOffset OccurredAtUtc);

internal sealed class WebhookDispatchChannel
{
    private readonly Channel<WebhookDispatchMessage> _channel = Channel.CreateBounded<WebhookDispatchMessage>(
        new BoundedChannelOptions(256)
        {
            FullMode = BoundedChannelFullMode.DropOldest,
            SingleReader = true,
            SingleWriter = false
        });

    public ValueTask WriteAsync(WebhookDispatchMessage message, CancellationToken cancellationToken) =>
        _channel.Writer.WriteAsync(message, cancellationToken);

    public IAsyncEnumerable<WebhookDispatchMessage> ReadAllAsync(CancellationToken cancellationToken) =>
        _channel.Reader.ReadAllAsync(cancellationToken);
}

internal sealed class DeliveryWebhookPublisher(
    WebhookDispatchChannel channel) : IDeliveryWebhookPublisher
{
    public async Task PublishEventAsync(
        DeliveryWebhookEvent webhookEvent,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(webhookEvent);

        await channel.WriteAsync(
            new WebhookDispatchMessage(
                webhookEvent.EventType,
                webhookEvent.ProjectId,
                webhookEvent.EnvironmentId,
                webhookEvent.ContainerId,
                webhookEvent.TargetKey,
                webhookEvent.Summary,
                webhookEvent.OccurredAtUtc),
            cancellationToken);
    }
}
