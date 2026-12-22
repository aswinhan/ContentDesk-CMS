namespace Modules.Common.Application.Dispatching;

internal sealed class Sender(IServiceProvider serviceProvider) : ISender
{
    private static readonly ConcurrentDictionary<Type, MethodInfo> DispatchMethodCache = new();

    public Task<Result<TResponse>> Send<TResponse>(
        IRequest<TResponse> request,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(request);

        var requestType = request.GetType();
        var method = DispatchMethodCache.GetOrAdd(
            requestType,
            type =>
            {
                var isCommand = type.GetInterfaces().Any(iface =>
                    iface.IsGenericType && iface.GetGenericTypeDefinition() == typeof(ICommand<>));

                var targetMethodName = isCommand
                    ? nameof(SendCommandCore)
                    : nameof(SendQueryCore);

                return typeof(Sender)
                    .GetMethod(targetMethodName, BindingFlags.Instance | BindingFlags.NonPublic)!
                    .MakeGenericMethod(type, typeof(TResponse));
            });

        return (Task<Result<TResponse>>)method.Invoke(this, [request, cancellationToken])!;
    }

    private Task<Result<TResponse>> SendCommandCore<TCommand, TResponse>(
        TCommand command,
        CancellationToken cancellationToken)
        where TCommand : ICommand<TResponse>
    {
        RequestHandlerDelegate<TResponse> handlerDelegate = () =>
        {
            var handler = serviceProvider.GetRequiredService<ICommandHandler<TCommand, TResponse>>();
            return handler.Handle(command, cancellationToken);
        };

        return ExecutePipeline(command, handlerDelegate, cancellationToken);
    }

    private Task<Result<TResponse>> SendQueryCore<TQuery, TResponse>(
        TQuery query,
        CancellationToken cancellationToken)
        where TQuery : IQuery<TResponse>
    {
        RequestHandlerDelegate<TResponse> handlerDelegate = () =>
        {
            var handler = serviceProvider.GetRequiredService<IQueryHandler<TQuery, TResponse>>();
            return handler.Handle(query, cancellationToken);
        };

        return ExecutePipeline(query, handlerDelegate, cancellationToken);
    }

    private Task<Result<TResponse>> ExecutePipeline<TRequest, TResponse>(
        TRequest request,
        RequestHandlerDelegate<TResponse> handlerDelegate,
        CancellationToken cancellationToken)
        where TRequest : IRequest<TResponse>
    {
        var behaviors = serviceProvider.GetServices<IPipelineBehavior<TRequest, TResponse>>().ToArray();
        for (var index = behaviors.Length - 1; index >= 0; index--)
        {
            var behavior = behaviors[index];
            var next = handlerDelegate;
            handlerDelegate = () => behavior.Handle(request, next, cancellationToken);
        }

        return handlerDelegate();
    }
}
