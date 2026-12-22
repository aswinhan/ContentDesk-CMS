namespace ContentDesk.ArchitectureTests;

public sealed class ModularMonolithArchitectureTests
{
    private static readonly string[] ModuleNames =
    [
        "IdentityAccess",
        "Workspace",
        "ContentCatalog",
        "LocalizationAi",
        "Delivery",
        "ActivityAudit",
        "SystemOperations"
    ];

    private static readonly Dictionary<string, string[]> AllowedOutboundPublicApis =
        new Dictionary<string, string[]>
        {
            ["IdentityAccess"] = ["Modules.ActivityAudit.PublicApi"],
            ["Workspace"] = ["Modules.ContentCatalog.PublicApi", "Modules.LocalizationAi.PublicApi", "Modules.ActivityAudit.PublicApi"],
            ["ContentCatalog"] = ["Modules.Workspace.PublicApi", "Modules.LocalizationAi.PublicApi", "Modules.Delivery.PublicApi", "Modules.ActivityAudit.PublicApi"],
            ["LocalizationAi"] = ["Modules.ContentCatalog.PublicApi", "Modules.ActivityAudit.PublicApi"],
            ["Delivery"] = ["Modules.Workspace.PublicApi", "Modules.ContentCatalog.PublicApi", "Modules.ActivityAudit.PublicApi"],
            ["ActivityAudit"] = [],
            ["SystemOperations"] = ["Modules.ActivityAudit.PublicApi"]
        };

    private static Assembly LoadAssembly(string name) => Assembly.Load(name);

    private static Assembly[] LoadAllSolutionAssemblies()
    {
        var names = new List<string>
        {
            "Modules.Common.Domain",
            "Modules.Common.Application",
            "Modules.Common.Infrastructure",
            "Modules.Common.API",
            "ContentDesk.ServiceDefaults",
            "ContentDesk.Host"
        };

        foreach (var module in ModuleNames)
        {
            names.Add($"Modules.{module}.Domain");
            names.Add($"Modules.{module}.PublicApi");
            names.Add($"Modules.{module}.Features");
            names.Add($"Modules.{module}.Infrastructure");
        }

        return names.Select(LoadAssembly).ToArray();
    }

    [Fact]
    public void Modules_Should_OnlyReferencePermittedPublicApisAcrossModules()
    {
        foreach (var module in ModuleNames)
        {
            var allowedOutbound = AllowedOutboundPublicApis[module];
            var layerAssemblies = new[]
            {
                LoadAssembly($"Modules.{module}.Domain"),
                LoadAssembly($"Modules.{module}.PublicApi"),
                LoadAssembly($"Modules.{module}.Features"),
                LoadAssembly($"Modules.{module}.Infrastructure")
            };

            foreach (var assembly in layerAssemblies)
            {
                var referencedModuleAssemblies = assembly.GetReferencedAssemblies()
                    .Select(reference => reference.Name!)
                    .Where(name =>
                        name.StartsWith("Modules.", StringComparison.Ordinal) &&
                        !name.StartsWith("Modules.Common.", StringComparison.Ordinal) &&
                        !name.StartsWith($"Modules.{module}.", StringComparison.Ordinal))
                    .ToArray();

                foreach (var foreignRef in referencedModuleAssemblies)
                {
                    foreignRef.ShouldEndWith(".PublicApi", Case.Sensitive, $"'{assembly.GetName().Name}' must only reference *.PublicApi across modules, found '{foreignRef}'.");
                    allowedOutbound.ShouldContain(foreignRef, $"'{assembly.GetName().Name}' is not permitted to reference '{foreignRef}'.");
                }
            }
        }
    }

    [Fact]
    public void ActivityAudit_Should_HaveZeroOutboundModuleReferences()
    {
        var auditAssemblies = new[]
        {
            LoadAssembly("Modules.ActivityAudit.Domain"),
            LoadAssembly("Modules.ActivityAudit.PublicApi"),
            LoadAssembly("Modules.ActivityAudit.Features"),
            LoadAssembly("Modules.ActivityAudit.Infrastructure")
        };

        foreach (var assembly in auditAssemblies)
        {
            var foreignModuleRefs = assembly.GetReferencedAssemblies()
                .Select(reference => reference.Name!)
                .Where(name =>
                    name.StartsWith("Modules.", StringComparison.Ordinal) &&
                    !name.StartsWith("Modules.Common.", StringComparison.Ordinal) &&
                    !name.StartsWith("Modules.ActivityAudit.", StringComparison.Ordinal))
                .ToArray();

            foreignModuleRefs.ShouldBeEmpty();
        }
    }

    [Fact]
    public void Solution_Should_HaveZeroMvcControllers()
    {
        var assemblies = LoadAllSolutionAssemblies();

        var controllerResult = Types.InAssemblies(assemblies)
            .That()
            .Inherit(typeof(ControllerBase))
            .Or()
            .HaveCustomAttribute(typeof(ApiControllerAttribute))
            .GetTypes();

        controllerResult.ShouldBeEmpty();
    }

    [Fact]
    public void HandlersValidatorsAndEndpoints_Should_BeSealed()
    {
        var assemblies = LoadAllSolutionAssemblies();

        var unsealed = Types.InAssemblies(assemblies)
            .That()
            .ImplementInterface(typeof(ICommandHandler<,>))
            .Or()
            .ImplementInterface(typeof(IQueryHandler<,>))
            .Or()
            .ImplementInterface(typeof(IValidator<>))
            .Or()
            .ImplementInterface(typeof(IEndpoint))
            .And()
            .AreNotAbstract()
            .Should()
            .BeSealed()
            .GetResult();

        unsealed.IsSuccessful.ShouldBeTrue();
    }

    [Fact]
    public void DomainAssemblies_Should_HaveZeroEfCoreInfrastructureOrAspNetCoreReferences()
    {
        var domainAssemblies = new List<Assembly> { LoadAssembly("Modules.Common.Domain") };
        domainAssemblies.AddRange(ModuleNames.Select(module => LoadAssembly($"Modules.{module}.Domain")));

        foreach (var assembly in domainAssemblies)
        {
            var forbiddenRefs = assembly.GetReferencedAssemblies()
                .Select(reference => reference.Name!)
                .Where(name =>
                    name.StartsWith("Microsoft.EntityFrameworkCore", StringComparison.Ordinal) ||
                    name.StartsWith("Microsoft.AspNetCore", StringComparison.Ordinal) ||
                    name.Contains(".Infrastructure", StringComparison.Ordinal))
                .ToArray();

            forbiddenRefs.ShouldBeEmpty($"Domain assembly '{assembly.GetName().Name}' must not reference EF, ASP.NET Core, or Infrastructure.");
        }
    }

    [Fact]
    public void CommonAssemblies_Should_HaveZeroBusinessModuleReferences()
    {
        var commonAssemblies = new[]
        {
            LoadAssembly("Modules.Common.Domain"),
            LoadAssembly("Modules.Common.Application"),
            LoadAssembly("Modules.Common.Infrastructure"),
            LoadAssembly("Modules.Common.API")
        };

        foreach (var assembly in commonAssemblies)
        {
            var businessRefs = assembly.GetReferencedAssemblies()
                .Select(reference => reference.Name!)
                .Where(name =>
                    name.StartsWith("Modules.", StringComparison.Ordinal) &&
                    !name.StartsWith("Modules.Common.", StringComparison.Ordinal))
                .ToArray();

            businessRefs.ShouldBeEmpty();
        }
    }

    [Fact]
    public void Solution_Should_HaveZeroMediatRReferences()
    {
        foreach (var assembly in LoadAllSolutionAssemblies())
        {
            var mediatrRefs = assembly.GetReferencedAssemblies()
                .Where(reference => reference.Name!.Contains("MediatR", StringComparison.OrdinalIgnoreCase))
                .ToArray();

            mediatrRefs.ShouldBeEmpty();
        }
    }

    [Fact]
    public void ModuleFeaturesAndInfrastructure_Should_NotUseDateTimeNowOrUtcNowDirectly()
    {
        var assembliesToCheck = ModuleNames
            .SelectMany(module => new[]
            {
                LoadAssembly($"Modules.{module}.Features"),
                LoadAssembly($"Modules.{module}.Infrastructure")
            })
            .ToArray();

        var forbiddenMethods = new[]
        {
            typeof(DateTime).GetProperty(nameof(DateTime.Now))!.GetGetMethod()!,
            typeof(DateTime).GetProperty(nameof(DateTime.UtcNow))!.GetGetMethod()!,
            typeof(DateTimeOffset).GetProperty(nameof(DateTimeOffset.Now))!.GetGetMethod()!,
            typeof(DateTimeOffset).GetProperty(nameof(DateTimeOffset.UtcNow))!.GetGetMethod()!
        };

        var violations = new List<string>();

        foreach (var assembly in assembliesToCheck)
        {
            foreach (var type in assembly.GetTypes())
            {
                const BindingFlags flags = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly;
                foreach (var method in type.GetMethods(flags))
                {
                    var il = method.GetMethodBody()?.GetILAsByteArray();
                    if (il is null)
                    {
                        continue;
                    }

                    for (var index = 0; index < il.Length - 4; index++)
                    {
                        if (il[index] is 0x28 or 0x6F) // call / callvirt
                        {
                            var token = BinaryPrimitives.ReadInt32LittleEndian(il.AsSpan(index + 1, 4));
                            try
                            {
                                var resolved = method.Module.ResolveMethod(token);
                                if (resolved is MethodInfo calledMethod && forbiddenMethods.Contains(calledMethod))
                                {
                                    violations.Add($"{type.FullName}.{method.Name} calls {calledMethod.DeclaringType?.Name}.{calledMethod.Name}");
                                }
                            }
                            catch
                            {
                                // Ignore generic/unresolved tokens in unrelated IL patterns
                            }
                        }
                    }
                }
            }
        }

        violations.ShouldBeEmpty();
    }
}
