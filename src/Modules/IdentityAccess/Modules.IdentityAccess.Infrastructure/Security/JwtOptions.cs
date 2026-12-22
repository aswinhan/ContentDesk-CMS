namespace Modules.IdentityAccess.Infrastructure.Security;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string? SigningKey { get; set; }
    public string Issuer { get; set; } = "ContentDesk.Identity";
    public string Audience { get; set; } = "ContentDesk.Api";
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 7;
    public string[] AllowedOrigins { get; set; } = [];
}

public sealed class JwtSigningMaterial
{
    public SymmetricSecurityKey SecurityKey { get; }
    public SigningCredentials SigningCredentials { get; }

    public JwtSigningMaterial(IOptions<JwtOptions> options, IHostEnvironment environment)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(environment);

        var configuredKey = options.Value.SigningKey;
        byte[] keyBytes;

        if (!string.IsNullOrWhiteSpace(configuredKey))
        {
            var rawBytes = Encoding.UTF8.GetBytes(configuredKey);
            keyBytes = rawBytes.Length >= 32
                ? rawBytes
                : SHA256.HashData(rawBytes);
        }
        else if (environment.IsDevelopment() || environment.IsEnvironment("Testing"))
        {
            keyBytes = RandomNumberGenerator.GetBytes(32);
        }
        else
        {
            throw new InvalidOperationException("Jwt:SigningKey must be configured in non-development environments.");
        }

        SecurityKey = new SymmetricSecurityKey(keyBytes);
        SigningCredentials = new SigningCredentials(SecurityKey, SecurityAlgorithms.HmacSha256);
    }
}