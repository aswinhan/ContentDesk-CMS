// System packages
global using System;
global using System.Collections.Generic;
global using System.Linq;
global using System.Reflection;
global using System.Text.RegularExpressions;
global using System.Threading;
global using System.Threading.Tasks;

// Microsoft packages
global using Microsoft.AspNetCore.Builder;
global using Microsoft.AspNetCore.Http;
global using Microsoft.AspNetCore.Routing;

// 3rd-party packages
global using FluentValidation;

// Internal packages
global using Modules.Common.API.Endpoints;
global using Modules.Common.API.RateLimiting;

global using Modules.Common.API.Results;
global using Modules.Common.Application.Abstractions.Cqrs;
global using Modules.Common.Application.Abstractions.Security;
global using Modules.Common.Domain.Primitives;
global using Modules.Common.Domain.Security;
global using Modules.IdentityAccess.Domain.Entities;
global using Modules.IdentityAccess.Features.Abstractions;
