// System packages
global using System;
global using System.Collections.Generic;
global using System.Globalization;
global using System.Linq;
global using System.Threading;
global using System.Threading.Tasks;

// Microsoft packages
global using Microsoft.EntityFrameworkCore;
global using Microsoft.EntityFrameworkCore.Metadata.Builders;
global using Microsoft.Extensions.Caching.Hybrid;
global using Microsoft.Extensions.Configuration;
global using Microsoft.Extensions.DependencyInjection;
global using Microsoft.Extensions.DependencyInjection.Extensions;

// 3rd-party packages
global using FluentValidation;

// Internal packages
global using Modules.ActivityAudit.PublicApi;
global using Modules.Common.API.Endpoints;
global using Modules.Common.Application;
global using Modules.Common.Application.Abstractions.Security;
global using Modules.Common.Domain.Primitives;
global using Modules.Common.Domain.Security;
global using Modules.Common.Infrastructure.Persistence;
global using Modules.ContentCatalog.PublicApi;
global using Modules.LocalizationAi.PublicApi;
global using Modules.Workspace.Domain.Entities;
global using Modules.Workspace.Features;
global using Modules.Workspace.Features.Abstractions;
global using Modules.Workspace.Infrastructure.Persistence;
global using Modules.Workspace.Infrastructure.Services;
global using Modules.Workspace.PublicApi;