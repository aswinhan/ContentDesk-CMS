namespace Modules.IdentityAccess.Domain.Entities;

public enum AccountStatus
{
    Active = 0,
    Locked = 1,
    Deactivated = 2
}

public sealed class UserAccount : Entity
{
    private UserAccount()
    {
    }

    public string Email { get; private set; } = string.Empty;
    public string FullName { get; private set; } = string.Empty;
    public string Initials { get; private set; } = string.Empty;
    public string PasswordHash { get; private set; } = string.Empty;
    public Guid RoleId { get; private set; }
    public bool MustChangePassword { get; private set; }
    public bool IsNewSelfSignup { get; private set; }
    public AccountStatus AccountStatus { get; private set; }
    public int FailedLoginCount { get; private set; }
    public DateTimeOffset? LockoutEndUtc { get; private set; }
    public DateTimeOffset? LastLoginAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }

    public static UserAccount Create(
        Guid id,
        string email,
        string fullName,
        string passwordHash,
        Guid roleId,
        bool mustChangePassword,
        bool isNewSelfSignup,
        AccountStatus accountStatus,
        DateTimeOffset createdAtUtc)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstNullOrWhiteSpace(email);
        Guard.AgainstNullOrWhiteSpace(fullName);
        Guard.AgainstNullOrWhiteSpace(passwordHash);
        Guard.AgainstDefaultGuid(roleId);

        return new UserAccount
        {
            Id = id,
            Email = email.Trim().ToLowerInvariant(),
            FullName = fullName.Trim(),
            Initials = ComputeInitials(fullName),
            PasswordHash = passwordHash,
            RoleId = roleId,
            MustChangePassword = mustChangePassword,
            IsNewSelfSignup = isNewSelfSignup,
            AccountStatus = accountStatus,
            FailedLoginCount = 0,
            CreatedAtUtc = createdAtUtc.ToUniversalTime()
        };
    }

    public bool IsLockedOutAt(DateTimeOffset utcNow)
    {
        if (AccountStatus == AccountStatus.Deactivated)
        {
            return true;
        }

        if (AccountStatus == AccountStatus.Locked)
        {
            return LockoutEndUtc is null || LockoutEndUtc > utcNow;
        }

        return LockoutEndUtc.HasValue && LockoutEndUtc > utcNow;
    }

    public void RecordFailedLogin(DateTimeOffset utcNow)
    {
        FailedLoginCount++;
        if (FailedLoginCount >= 5)
        {
            LockoutEndUtc = utcNow.AddMinutes(15);
            AccountStatus = AccountStatus.Locked;
        }
        else if (FailedLoginCount == 4)
        {
            LockoutEndUtc = utcNow.AddMinutes(5);
        }
        else if (FailedLoginCount == 3)
        {
            LockoutEndUtc = utcNow.AddMinutes(1);
        }
    }

    public void RecordSuccessfulLogin(DateTimeOffset utcNow)
    {
        FailedLoginCount = 0;
        LockoutEndUtc = null;
        if (AccountStatus == AccountStatus.Locked)
        {
            AccountStatus = AccountStatus.Active;
        }

        LastLoginAtUtc = utcNow.ToUniversalTime();
    }

    public void IssueTemporaryPassword(string newPasswordHash)
    {
        Guard.AgainstNullOrWhiteSpace(newPasswordHash);
        PasswordHash = newPasswordHash;
        MustChangePassword = true;
        FailedLoginCount = 0;
        LockoutEndUtc = null;
    }

    public void CompletePasswordChange(string newPasswordHash)
    {
        Guard.AgainstNullOrWhiteSpace(newPasswordHash);
        PasswordHash = newPasswordHash;
        MustChangePassword = false;
        FailedLoginCount = 0;
        LockoutEndUtc = null;
    }

    public void UpdateGovernance(Guid roleId, AccountStatus status, bool clearNewSignupFlag)
    {
        Guard.AgainstDefaultGuid(roleId);
        RoleId = roleId;
        AccountStatus = status;
        if (status == AccountStatus.Active)
        {
            FailedLoginCount = 0;
            LockoutEndUtc = null;
        }

        if (clearNewSignupFlag)
        {
            IsNewSelfSignup = false;
        }
    }

    public void SetStatus(AccountStatus status)
    {
        AccountStatus = status;
        if (status == AccountStatus.Active)
        {
            FailedLoginCount = 0;
            LockoutEndUtc = null;
        }
    }

    public static string ComputeInitials(string fullName)
    {
        var parts = fullName.Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (parts.Length >= 2)
        {
            return $"{char.ToUpperInvariant(parts[0][0])}{char.ToUpperInvariant(parts[^1][0])}";
        }

        var trimmed = fullName.Trim();
        return trimmed.Length >= 2
            ? trimmed[..2].ToUpperInvariant()
            : trimmed.ToUpperInvariant();
    }
}