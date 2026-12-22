// System packages
global using System;
global using System.Collections.Concurrent;
global using System.Collections.Generic;
global using System.Diagnostics;
global using System.Diagnostics.CodeAnalysis;
global using System.Linq;
global using System.Reflection;
global using System.Threading;
global using System.Threading.Tasks;

// Microsoft packages
global using Microsoft.Extensions.DependencyInjection;
global using Microsoft.Extensions.DependencyInjection.Extensions;
global using Microsoft.Extensions.Logging;

// 3rd-party packages
global using FluentValidation;

// Internal packages
global using Modules.Common.Application.Abstractions.Cqrs;
global using Modules.Common.Application.Abstractions.Security;
global using Modules.Common.Application.Behaviors;
global using Modules.Common.Application.Dispatching;
global using Modules.Common.Domain.Primitives;
