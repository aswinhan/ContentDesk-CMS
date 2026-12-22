namespace Modules.IdentityAccess.Infrastructure.Security;

internal sealed class JwtTokenGenerator(
    IOptions<JwtOptions> jwtOptions,
    JwtSigningMaterial signingMaterial,
    TimeProvider timeProvider)
{
    private static readonly JwtSecurityTokenHandler TokenHandler = new();

    public string GenerateAccessToken(UserSecuritySnapshot snapshot)
    {
        var utcNow = timeProvider.GetUtcNow().UtcDateTime;
        var minutes = Math.Clamp(jwtOptions.Value.AccessTokenMinutes, 5, 60);

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, snapshot.UserId.ToString("D")),
            new(JwtRegisteredClaimNames.Sub, snapshot.UserId.ToString("D")),
            new(ClaimTypes.Email, snapshot.Email),
            new(JwtRegisteredClaimNames.Email, snapshot.Email),
            new(ClaimTypes.Name, snapshot.FullName),
            new(ClaimTypes.Role, snapshot.RoleCode),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N"))
        };

        var descriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(claims),
            Expires = utcNow.AddMinutes(minutes),
            NotBefore = utcNow.AddSeconds(-5),
            IssuedAt = utcNow,
            Issuer = jwtOptions.Value.Issuer,
            Audience = jwtOptions.Value.Audience,
            SigningCredentials = signingMaterial.SigningCredentials
        };

        var token = TokenHandler.CreateToken(descriptor);
        return TokenHandler.WriteToken(token);
    }

    public static (string RawToken, byte[] TokenHash) GenerateRefreshToken()
    {
        var randomBytes = RandomNumberGenerator.GetBytes(32);
        var rawToken = Base64UrlEncoder.Encode(randomBytes);
        var hash = HashRefreshToken(rawToken);
        return (rawToken, hash);
    }

    public static byte[] HashRefreshToken(string rawToken) =>
        SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));

    public static string GenerateTemporaryPassword()
    {
        const string upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
        const string lower = "abcdefghijkmnopqrstuvwxyz";
        const string digits = "23456789";
        const string special = "!@#$%^&*";
        const string all = upper + lower + digits + special;

        Span<char> chars = stackalloc char[16];
        chars[0] = upper[RandomNumberGenerator.GetInt32(upper.Length)];
        chars[1] = lower[RandomNumberGenerator.GetInt32(lower.Length)];
        chars[2] = digits[RandomNumberGenerator.GetInt32(digits.Length)];
        chars[3] = special[RandomNumberGenerator.GetInt32(special.Length)];

        for (var index = 4; index < chars.Length; index++)
        {
            chars[index] = all[RandomNumberGenerator.GetInt32(all.Length)];
        }

        RandomNumberGenerator.Shuffle(chars);
        return new string(chars);
    }
}