namespace Modules.Delivery.PublicApi;

public sealed record DeliveryWebhookEvent(
    string EventType,
    Guid ProjectId,
    Guid EnvironmentId,
    Guid? ContainerId,
    string TargetKey,
    string Summary,
    DateTimeOffset OccurredAtUtc);

public interface IDeliveryWebhookPublisher
{
    Task PublishEventAsync(
        DeliveryWebhookEvent webhookEvent,
        CancellationToken cancellationToken = default);
}
