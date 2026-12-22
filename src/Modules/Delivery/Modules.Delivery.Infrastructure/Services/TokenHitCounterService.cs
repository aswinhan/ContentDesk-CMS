namespace Modules.Delivery.Infrastructure.Services;

internal sealed partial class TokenHitCounterService(
    IServiceScopeFactory scopeFactory,
    ILogger<TokenHitCounterService> logger) : BackgroundService
{
    private sealed class HitBucket
    {
        public long Hits;
        public long LastUsedTicks;
    }

    private readonly ConcurrentDictionary<Guid, HitBucket> _buckets = new();

    [LoggerMessage(Level = LogLevel.Warning, Message = "Failed to flush API token hit counters to SQL Server.")]
    private static partial void LogFlushError(ILogger logger, Exception exception);

    public void RecordHit(Guid tokenId, DateTimeOffset utcNow)
    {
        var bucket = _buckets.GetOrAdd(tokenId, _ => new HitBucket());
        Interlocked.Increment(ref bucket.Hits);
        Interlocked.Exchange(ref bucket.LastUsedTicks, utcNow.UtcTicks);
    }

    public long GetPendingHits(Guid tokenId) =>
        _buckets.TryGetValue(tokenId, out var bucket) ? Interlocked.Read(ref bucket.Hits) : 0;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await FlushAsync(stoppingToken);
        }
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        await base.StopAsync(cancellationToken);
        await FlushAsync(CancellationToken.None);
    }

    public async Task FlushAsync(CancellationToken cancellationToken)
    {
        if (_buckets.IsEmpty)
        {
            return;
        }

        var snapshot = new List<(Guid TokenId, long Hits, DateTimeOffset LastUsed)>();
        foreach (var (tokenId, bucket) in _buckets)
        {
            var hits = Interlocked.Exchange(ref bucket.Hits, 0);
            if (hits <= 0)
            {
                continue;
            }

            var ticks = Interlocked.Read(ref bucket.LastUsedTicks);
            var lastUsed = new DateTimeOffset(ticks, TimeSpan.Zero);
            snapshot.Add((tokenId, hits, lastUsed));
        }

        if (snapshot.Count == 0)
        {
            return;
        }

        try
        {
            await using var scope = scopeFactory.CreateAsyncScope();
            var dbContext = scope.ServiceProvider.GetRequiredService<DeliveryDbContext>();
            var ids = snapshot.Select(s => s.TokenId).ToArray();
            var entities = await dbContext.ApiAccessTokens
                .Where(t => ids.Contains(t.Id))
                .ToDictionaryAsync(t => t.Id, cancellationToken);

            foreach (var (tokenId, hits, lastUsed) in snapshot)
            {
                if (entities.TryGetValue(tokenId, out var token))
                {
                    token.RecordHits(hits, lastUsed);
                }
            }

            await dbContext.SaveChangesAsync(cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            LogFlushError(logger, ex);
        }
    }
}
