// System packages
global using System;
global using System.Buffers.Binary;
global using System.Collections.Generic;
global using System.Linq;
global using System.Reflection;

// Microsoft packages
global using Microsoft.AspNetCore.Mvc;
global using Microsoft.EntityFrameworkCore;

// 3rd-party packages
global using FluentValidation;
global using NetArchTest.Rules;
global using Shouldly;
global using Xunit;

// Internal packages
global using Modules.Common.API.Endpoints;
global using Modules.Common.Application.Abstractions.Cqrs;
