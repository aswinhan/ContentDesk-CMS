// System packages
global using System;
global using System.Collections.Concurrent;
global using System.Collections.Generic;
global using System.Linq;
global using System.Threading;
global using System.Threading.Tasks;

// Microsoft packages
global using Microsoft.EntityFrameworkCore;
global using Microsoft.EntityFrameworkCore.Diagnostics;
global using Microsoft.EntityFrameworkCore.Infrastructure;
global using Microsoft.Extensions.Caching.Hybrid;
global using Microsoft.Extensions.DependencyInjection;
global using Microsoft.Extensions.DependencyInjection.Extensions;

// 3rd-party packages

// Internal packages
global using Modules.Common.Application.Abstractions.Jobs;
global using Modules.Common.Application.Abstractions.Security;
global using Modules.Common.Domain.Primitives;
global using Modules.Common.Infrastructure.Caching;
global using Modules.Common.Infrastructure.Jobs;
global using Modules.Common.Infrastructure.Persistence;
global using Modules.Common.Infrastructure.Time;
