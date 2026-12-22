namespace Modules.IdentityAccess.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddIdentityAccessModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(services);
        ArgumentNullException.ThrowIfNull(configuration);

        services.AddDbContext<IdentityAccessDbContext>((serviceProvider, options) =>
        {
            var resolvedConnectionString = serviceProvider.GetService<IConfiguration>()?.GetConnectionString("ContentDeskDb")
                ?? configuration.GetConnectionString("ContentDeskDb");

            if (!string.IsNullOrWhiteSpace(resolvedConnectionString))
            {
                options.UseSqlServer(
                    resolvedConnectionString,
                    sqlOptions => BaseModuleDbContext.ConfigureSqlServer(
                        sqlOptions,
                        IdentityAccessDbContext.Schema,
                        "__EFMigrationsHistory_IdentityAccess"));
            }

            options.AddInterceptors(serviceProvider.GetRequiredService<AuditableEntityInterceptor>());
        });

        services.AddOptions<JwtOptions>()
            .Configure<IConfiguration>((options, resolvedConfig) =>
                resolvedConfig.GetSection(JwtOptions.SectionName).Bind(options));

        services.TryAddSingleton<JwtSigningMaterial>();
        services.TryAddSingleton<JwtTokenGenerator>();
        services.TryAddScoped<IPasswordHasher<UserAccount>, PasswordHasher<UserAccount>>();

        services.TryAddScoped<HybridCacheUserSecurityResolver>();
        services.TryAddScoped<IUserSecurityContextResolver>(sp => sp.GetRequiredService<HybridCacheUserSecurityResolver>());
        services.TryAddScoped<IIdentityAuthService, IdentityAuthService>();
        services.TryAddScoped<IAllowedDomainAdminService, AllowedDomainAdminService>();
        services.TryAddScoped<IRbacAdminService, RbacAdminService>();
        services.TryAddScoped<IIdentityAccessPublicApi, IdentityAccessPublicApiService>();

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer();

        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>, JwtSigningMaterial>((options, jwtOptions, signingMaterial) =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = signingMaterial.SecurityKey,
                    ValidateIssuer = true,
                    ValidIssuer = jwtOptions.Value.Issuer,
                    ValidateAudience = true,
                    ValidAudience = jwtOptions.Value.Audience,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(15)
                };
            });

        services.AddAuthorization();

        services.AddCqrsHandlersFromAssembly(AssemblyReference.Assembly);
        services.AddEndpoints(AssemblyReference.Assembly);
        services.AddValidatorsFromAssembly(AssemblyReference.Assembly, includeInternalTypes: true);

        return services;
    }
}