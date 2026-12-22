var builder = WebApplication.CreateBuilder(args);

builder.AddServiceDefaults();

var hasRedisL2 = !string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("redis"));
if (hasRedisL2)
{
    builder.AddRedisDistributedCache("redis");
}

builder.Services
    .AddCommonApplication()
    .AddCommonInfrastructure()
    .AddCommonApi();

builder.Services.AddEndpoints(typeof(Program).Assembly);

builder.Services.AddOpenApi("v1", options =>
{
    options.AddDocumentTransformer<BearerSecuritySchemeTransformer>();
    options.AddOperationTransformer<RemoveJsonPatchContentTypeTransformer>();
});

builder.Services
    .AddIdentityAccessModule(builder.Configuration)
    .AddWorkspaceModule(builder.Configuration)
    .AddContentCatalogModule(builder.Configuration)
    .AddLocalizationAiModule(builder.Configuration)
    .AddDeliveryModule(builder.Configuration)
    .AddActivityAuditModule(builder.Configuration)
    .AddSystemOperationsModule(builder.Configuration);

builder.Services.AddContentDeskRateLimiting(builder.Configuration, builder.Environment);

var app = builder.Build();

HostLog.LogHybridCacheMode(app.Logger, hasRedisL2 ? "L1 + Redis L2" : "L1 Only");

await app.MigrateAndSeedM5Async();

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

app.UseMiddleware<CorrelationIdMiddleware>();
app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseMiddleware<OpenApiVersionRewriteMiddleware>();

app.UseAuthentication();
app.UseMiddleware<UserSecurityContextMiddleware>();
app.UseAuthorization();
app.UseMiddleware<AuthRateLimitPartitionMiddleware>();
app.UseRateLimiter();

app.MapOpenApi();

if (app.Environment.IsDevelopment())
{
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "ContentDesk CMS API v1");
        options.RoutePrefix = "swagger";
        options.DocumentTitle = "ContentDesk CMS — Swagger UI (Development)";
        options.DisplayRequestDuration();
        options.EnablePersistAuthorization();
    });
}

app.MapDefaultEndpoints();
app.MapApiEndpoints();

app.Run();

public partial class Program;

internal static partial class HostLog
{
    [LoggerMessage(Level = LogLevel.Information, Message = "HybridCache Mode: {HybridCacheMode}")]
    public static partial void LogHybridCacheMode(ILogger logger, string hybridCacheMode);
}
