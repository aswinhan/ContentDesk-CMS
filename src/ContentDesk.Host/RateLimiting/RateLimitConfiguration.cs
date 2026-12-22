namespace ContentDesk.Host.RateLimiting;

internal static class RateLimitConfiguration
{
    public static IServiceCollection AddContentDeskRateLimiting(
        this IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, cancellationToken) =>
            {
                context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                context.HttpContext.Response.ContentType = "application/problem+json; charset=utf-8";

                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    context.HttpContext.Response.Headers.RetryAfter =
                        ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
                }

                var problem = new ProblemDetails
                {
                    Status = StatusCodes.Status429TooManyRequests,
                    Title = "Too Many Requests",
                    Detail = "Rate limit exceeded. Please retry after the cooldown window.",
                    Type = "https://tools.ietf.org/html/rfc6585#section-4"
                };
                problem.Extensions["code"] = "RateLimit.Exceeded";

                await context.HttpContext.Response.WriteAsJsonAsync(problem, cancellationToken);
            };

            options.AddPolicy(RateLimitPolicyNames.AuthPolicy, httpContext =>
            {
                var cfg = httpContext.RequestServices.GetRequiredService<IConfiguration>();
                var env = httpContext.RequestServices.GetRequiredService<IHostEnvironment>();
                var defaultPermit = env.IsDevelopment() || env.IsEnvironment("Testing") ? 1000 : 15;
                var permitLimit = cfg.GetValue("RateLimiting:Auth:PermitLimit", defaultPermit);
                var windowSeconds = cfg.GetValue("RateLimiting:Auth:WindowSeconds", 60);

                var ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                var email = httpContext.Items[AuthRateLimitPartitionMiddleware.EmailItemKey] as string ?? "anon";
                var partitionKey = $"{ip}:{email}";

                return RateLimitPartition.GetFixedWindowLimiter(
                    partitionKey,
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = Math.Max(1, permitLimit),
                        Window = TimeSpan.FromSeconds(Math.Max(1, windowSeconds)),
                        QueueLimit = 0,
                        AutoReplenishment = true
                    });
            });

            options.AddPolicy(RateLimitPolicyNames.DeliveryPolicy, httpContext =>
            {
                var cfg = httpContext.RequestServices.GetRequiredService<IConfiguration>();
                var env = httpContext.RequestServices.GetRequiredService<IHostEnvironment>();
                var defaultPermit = env.IsDevelopment() || env.IsEnvironment("Testing") ? 10000 : 300;
                var permitLimit = cfg.GetValue("RateLimiting:Delivery:PermitLimit", defaultPermit);
                var windowSeconds = cfg.GetValue("RateLimiting:Delivery:WindowSeconds", 60);

                var partitionKey = ResolveDeliveryPartitionKey(httpContext);
                return RateLimitPartition.GetSlidingWindowLimiter(
                    partitionKey,
                    _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = Math.Max(1, permitLimit),
                        Window = TimeSpan.FromSeconds(Math.Max(1, windowSeconds)),
                        SegmentsPerWindow = 4,
                        QueueLimit = 0,
                        AutoReplenishment = true
                    });
            });

            options.AddPolicy(RateLimitPolicyNames.HeavyOpsPolicy, httpContext =>
            {
                var cfg = httpContext.RequestServices.GetRequiredService<IConfiguration>();
                var env = httpContext.RequestServices.GetRequiredService<IHostEnvironment>();
                var defaultPermit = env.IsDevelopment() || env.IsEnvironment("Testing") ? 500 : 20;
                var permitLimit = cfg.GetValue("RateLimiting:HeavyOps:PermitLimit", defaultPermit);
                var windowSeconds = cfg.GetValue("RateLimiting:HeavyOps:WindowSeconds", 60);

                var currentUser = httpContext.RequestServices.GetService<ICurrentUserContext>();
                var partitionKey = currentUser?.UserId?.ToString("D")
                    ?? httpContext.Connection.RemoteIpAddress?.ToString()
                    ?? "anon";

                return RateLimitPartition.GetSlidingWindowLimiter(
                    partitionKey,
                    _ => new SlidingWindowRateLimiterOptions
                    {
                        PermitLimit = Math.Max(1, permitLimit),
                        Window = TimeSpan.FromSeconds(Math.Max(1, windowSeconds)),
                        SegmentsPerWindow = 4,
                        QueueLimit = 0,
                        AutoReplenishment = true
                    });
            });
        });

        return services;
    }

    private static string ResolveDeliveryPartitionKey(HttpContext httpContext)
    {
        var authHeader = httpContext.Request.Headers.Authorization.ToString();
        if (authHeader.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
        {
            var token = authHeader["Bearer ".Length..].Trim();
            if (!string.IsNullOrEmpty(token))
            {
                var hash = SHA256.HashData(Encoding.UTF8.GetBytes(token));
                return $"tok:{Convert.ToHexStringLower(hash.AsSpan(0, 8))}";
            }
        }

        var currentUser = httpContext.RequestServices.GetService<ICurrentUserContext>();
        if (currentUser?.UserId is Guid userId)
        {
            return $"usr:{userId:D}";
        }

        return $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";
    }
}