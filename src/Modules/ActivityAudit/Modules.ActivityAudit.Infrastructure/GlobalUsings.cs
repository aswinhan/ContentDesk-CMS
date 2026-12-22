// System packages
global using System;
global using System.Collections.Generic;
global using System.Data;
global using System.Globalization;
global using System.Linq;
global using System.Text.Json;
global using System.Text.Json.Nodes;
global using System.Threading;
global using System.Threading.Tasks;

// Microsoft packages
global using Microsoft.Data.SqlClient;
global using Microsoft.EntityFrameworkCore;
global using Microsoft.EntityFrameworkCore.Metadata.Builders;
global using Microsoft.Extensions.Configuration;
global using Microsoft.Extensions.DependencyInjection;
global using Microsoft.Extensions.DependencyInjection.Extensions;

// 3rd-party packages
global using FluentValidation;

// Internal packages
global using Modules.ActivityAudit.Domain;
global using Modules.ActivityAudit.Domain.Entities;
global using Modules.ActivityAudit.Features;
global using Modules.ActivityAudit.Features.Abstractions;
global using Modules.ActivityAudit.Infrastructure.Persistence;
global using Modules.ActivityAudit.Infrastructure.Services;
global using Modules.ActivityAudit.PublicApi;
global using Modules.Common.API.Endpoints;
global using Modules.Common.Application;
global using Modules.Common.Application.Abstractions.Security;
global using Modules.Common.Domain.Primitives;
global using Modules.Common.Infrastructure.Persistence;
