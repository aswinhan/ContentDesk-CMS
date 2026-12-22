namespace Modules.Workspace.Domain.Entities;

public enum EnvironmentKind
{
    Dev = 0,
    Stage = 1,
    ProductionVersion = 2
}

public sealed class Project : AuditableEntity
{
    private Project()
    {
    }

    public string Name { get; private set; } = string.Empty;
    public string Slug { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;
    public Guid? ActiveProductionEnvironmentId { get; private set; }
    public int LocaleCount { get; private set; } = 12;
    public byte[] RowVersion { get; private set; } = [];

    public static Project Create(
        Guid id,
        string name,
        string description,
        int localeCount = 12)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstNullOrWhiteSpace(name);

        var slug = SlugHelper.NormalizeSlug(name);
        if (slug.Length < 2)
        {
            throw new ArgumentException("Project name must produce a valid slug of at least 2 characters.", nameof(name));
        }

        return new Project
        {
            Id = id,
            Name = name.Trim(),
            Slug = slug,
            Description = string.IsNullOrWhiteSpace(description)
                ? "Localized product workspace with mandatory en-US base"
                : description.Trim(),
            LocaleCount = Math.Clamp(localeCount, 1, 40)
        };
    }

    public void SetActiveProductionEnvironment(Guid environmentId)
    {
        Guard.AgainstDefaultGuid(environmentId);
        ActiveProductionEnvironmentId = environmentId;
    }
}

public sealed class ProjectEnvironment : AuditableEntity
{
    private ProjectEnvironment()
    {
    }

    public Guid ProjectId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public EnvironmentKind EnvironmentKind { get; private set; }
    public Guid? ClonedFromEnvironmentId { get; private set; }
    public string ClonedFromLabel { get; private set; } = "Base";
    public string? CloneNotes { get; private set; }
    public bool IsCloning { get; private set; }

    public static ProjectEnvironment Create(
        Guid id,
        Guid projectId,
        string name,
        EnvironmentKind environmentKind,
        Guid? clonedFromEnvironmentId,
        string clonedFromLabel,
        string? cloneNotes = null)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(projectId);
        var normalizedName = SlugHelper.NormalizeSlug(name);
        Guard.AgainstNullOrWhiteSpace(normalizedName);

        return new ProjectEnvironment
        {
            Id = id,
            ProjectId = projectId,
            Name = normalizedName,
            EnvironmentKind = environmentKind,
            ClonedFromEnvironmentId = clonedFromEnvironmentId,
            ClonedFromLabel = string.IsNullOrWhiteSpace(clonedFromLabel) ? "Base" : clonedFromLabel.Trim(),
            CloneNotes = string.IsNullOrWhiteSpace(cloneNotes) ? null : cloneNotes.Trim(),
            IsCloning = false
        };
    }

    public void PromoteToProductionVersion() => EnvironmentKind = EnvironmentKind.ProductionVersion;
}

public sealed class Container : AuditableEntity
{
    private Container()
    {
    }

    public Guid ProjectId { get; private set; }
    public Guid EnvironmentId { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string Slug { get; private set; } = string.Empty;
    public string Description { get; private set; } = string.Empty;

    public static Container Create(
        Guid id,
        Guid projectId,
        Guid environmentId,
        string name,
        string description)
    {
        Guard.AgainstDefaultGuid(id);
        Guard.AgainstDefaultGuid(projectId);
        Guard.AgainstDefaultGuid(environmentId);
        Guard.AgainstNullOrWhiteSpace(name);

        var slug = SlugHelper.NormalizeSlug(name);
        if (slug.Length < 2)
        {
            throw new ArgumentException("Container name must produce a valid slug of at least 2 characters.", nameof(name));
        }

        return new Container
        {
            Id = id,
            ProjectId = projectId,
            EnvironmentId = environmentId,
            Name = slug,
            Slug = slug,
            Description = string.IsNullOrWhiteSpace(description)
                ? "Localized StaticText & SVG container"
                : description.Trim()
        };
    }
}

public static class SlugHelper
{
    public static string NormalizeSlug(string rawInput)
    {
        if (string.IsNullOrWhiteSpace(rawInput))
        {
            return string.Empty;
        }

        var builder = new StringBuilder(rawInput.Length);
        var lastWasHyphen = false;

        foreach (var ch in rawInput.Trim().ToLowerInvariant())
        {
            if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9'))
            {
                builder.Append(ch);
                lastWasHyphen = false;
            }
            else if (!lastWasHyphen && builder.Length > 0)
            {
                builder.Append('-');
                lastWasHyphen = true;
            }
        }

        return builder.ToString().Trim('-');
    }
}