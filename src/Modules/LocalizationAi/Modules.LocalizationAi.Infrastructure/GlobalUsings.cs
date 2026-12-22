// System packages
global using System;
global using System.Buffers;
global using System.ClientModel;
global using System.Collections.Concurrent;
global using System.Collections.Generic;
global using System.Diagnostics;
global using System.Globalization;
global using System.Linq;
global using System.Text;
global using System.Text.Json;
global using System.Text.Json.Nodes;
global using System.Text.Json.Serialization;
global using System.Text.RegularExpressions;
global using System.Threading;
global using System.Threading.Channels;
global using System.Threading.Tasks;

// Microsoft packages
global using Microsoft.AspNetCore.DataProtection;
global using Microsoft.EntityFrameworkCore;
global using Microsoft.EntityFrameworkCore.Metadata.Builders;
global using Microsoft.Extensions.AI;
global using Microsoft.Extensions.Caching.Hybrid;
global using Microsoft.Extensions.Configuration;
global using Microsoft.Extensions.DependencyInjection;
global using Microsoft.Extensions.DependencyInjection.Extensions;
global using Microsoft.Extensions.Diagnostics.HealthChecks;

global using Microsoft.Extensions.Hosting;
global using Microsoft.Extensions.Logging;

// 3rd-party packages
global using FluentValidation;
global using OllamaSharp;
global using OpenAI;

// Internal packages
global using Modules.ActivityAudit.PublicApi;
global using Modules.Common.API.Endpoints;
global using Modules.Common.Application;
global using Modules.Common.Application.Abstractions.Jobs;
global using Modules.Common.Application.Abstractions.Security;
global using Modules.Common.Domain.Primitives;
global using Modules.Common.Domain.Security;
global using Modules.Common.Infrastructure.Persistence;
global using Modules.ContentCatalog.PublicApi;
global using Modules.LocalizationAi.Domain.Entities;
global using Modules.LocalizationAi.Domain.Services;
global using Modules.LocalizationAi.Infrastructure.HealthChecks;

global using Modules.LocalizationAi.Features;
global using Modules.LocalizationAi.Features.Abstractions;
global using Modules.LocalizationAi.Infrastructure.Persistence;
global using Modules.LocalizationAi.Infrastructure.Services;
global using Modules.LocalizationAi.PublicApi;