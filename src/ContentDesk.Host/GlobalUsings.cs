// System packages
global using System;
global using System.Globalization;
global using System.IO;
global using System.Security.Cryptography;
global using System.Text;
global using System.Threading.RateLimiting;

global using System.Collections.Generic;
global using System.Linq;
global using System.Text.Json;
global using System.Threading;
global using System.Threading.Tasks;

// Microsoft packages
global using Microsoft.AspNetCore.Builder;
global using Microsoft.AspNetCore.Http;
global using Microsoft.AspNetCore.Mvc;
global using Microsoft.AspNetCore.RateLimiting;
global using Microsoft.Extensions.Options;

global using Microsoft.AspNetCore.Identity;
global using Microsoft.AspNetCore.Routing;
global using Microsoft.EntityFrameworkCore;
global using Microsoft.Extensions.Configuration;
global using Microsoft.Extensions.DependencyInjection;
global using Microsoft.Extensions.Hosting;
global using Microsoft.Extensions.Logging;

// 3rd-party packages
global using ContentDesk.Host.RateLimiting;
global using Modules.Common.API.RateLimiting;


// Internal packages
global using ContentDesk.Host.Initialization;
global using Modules.ActivityAudit.Infrastructure;
global using Modules.ActivityAudit.Infrastructure.Persistence;
global using Modules.ActivityAudit.PublicApi;
global using Modules.Common.API;
global using Modules.Common.API.Endpoints;
global using Modules.Common.API.Middleware;
global using Modules.Common.API.OpenApi;
global using Modules.Common.API.Results;
global using Modules.Common.Application;
global using Modules.Common.Application.Abstractions.Security;
global using Modules.Common.Domain.Primitives;
global using Modules.Common.Domain.Security;
global using Modules.Common.Infrastructure;
global using Modules.ContentCatalog.Domain.Entities;
global using Modules.ContentCatalog.Infrastructure;
global using Modules.ContentCatalog.Infrastructure.Persistence;
global using Modules.ContentCatalog.Infrastructure.Services;
global using Modules.Delivery.Domain.Entities;
global using Modules.Delivery.Features.Abstractions;
global using Modules.Delivery.Infrastructure;
global using Modules.Delivery.Infrastructure.Persistence;
global using Modules.IdentityAccess.Domain.Entities;
global using Modules.IdentityAccess.Features.Abstractions;
global using Modules.IdentityAccess.Infrastructure;
global using Modules.IdentityAccess.Infrastructure.Persistence;
global using Modules.LocalizationAi.Domain.Entities;
global using Modules.LocalizationAi.Domain.Services;
global using Modules.SystemOperations.Domain.Entities;
global using Modules.SystemOperations.Infrastructure.Options;
global using Modules.SystemOperations.Infrastructure.Persistence;

global using Modules.LocalizationAi.Features.Abstractions;
global using Modules.LocalizationAi.Infrastructure;
global using Modules.LocalizationAi.Infrastructure.Persistence;
global using Modules.LocalizationAi.PublicApi;
global using Modules.SystemOperations.Infrastructure;
global using Modules.Workspace.Domain.Entities;
global using Modules.Workspace.Features.Abstractions;
global using Modules.Workspace.Infrastructure;
global using Modules.Workspace.Infrastructure.Persistence;
