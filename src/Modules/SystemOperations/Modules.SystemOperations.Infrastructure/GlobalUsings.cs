// System packages
global using System;
global using System.Collections.Generic;
global using System.Data;
global using System.Diagnostics.CodeAnalysis;
global using System.Globalization;
global using System.IO;
global using System.Linq;
global using System.Security.Claims;
global using System.Security.Cryptography;
global using System.Text;
global using System.Text.Json;
global using System.Threading;
global using System.Threading.Tasks;


global using Microsoft.AspNetCore.DataProtection;
global using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
global using Microsoft.AspNetCore.Http;
global using Microsoft.Data.SqlClient;

// Microsoft packages
global using Microsoft.EntityFrameworkCore;
global using Microsoft.Extensions.Configuration;
global using Microsoft.EntityFrameworkCore.Metadata.Builders;
global using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

global using Microsoft.Extensions.DependencyInjection;

// 3rd-party packages
global using Microsoft.Extensions.DependencyInjection.Extensions;
global using Microsoft.Extensions.Diagnostics.HealthChecks;
global using Microsoft.Extensions.Hosting;
global using Microsoft.Extensions.Logging;
global using Microsoft.Extensions.Options;

global using FluentValidation;

// Internal packages
global using Modules.SystemOperations.Features;
global using Modules.SystemOperations.Infrastructure.Persistence;
global using Modules.ActivityAudit.PublicApi;
global using Modules.Common.Application;

global using Modules.Common.API.Middleware;
global using Modules.Common.Application.Abstractions.Jobs;
global using Modules.Common.Application.Abstractions.Security;
global using Modules.Common.Domain.Primitives;
global using Modules.SystemOperations.Domain.Entities;
global using Modules.SystemOperations.Domain.Services;
global using Modules.SystemOperations.Features.Abstractions;
global using Modules.SystemOperations.Infrastructure.HealthChecks;
global using Modules.SystemOperations.Infrastructure.Jobs;
global using Modules.SystemOperations.Infrastructure.Options;
global using Modules.SystemOperations.Infrastructure.Services;

global using Modules.Common.API.Endpoints;
global using Modules.Common.Infrastructure.Persistence;
