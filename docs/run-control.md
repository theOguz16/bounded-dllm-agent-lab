# Run Control V1

## Abort reasons

`RunController` fixes the first structured abort reason and exposes a real `AbortSignal`. Later abort requests are no-ops. `throwIfAborted()` raises `RUN_ABORTED` with the structured reason attached.

## Cleanup semantics

Cleanup handlers execute once in reverse registration order. Failures are sanitized and recorded without stopping remaining handlers. Repeated `cleanup()` calls return the cached report, and registration closes when cleanup starts. A critical cleanup failure prevents successful artifact publication and terminates the run with an internal abort diagnostic.

## Timeout behavior

`runBoundedTask()` supports a positive `timeoutMs` and an external `AbortSignal`. Timers and external listeners are registered as cleanup handlers and removed at run completion.

## Terminal event and state

Timeout, external cancellation, and governance termination move an existing workspace to `terminated` before the single `run.failed` terminal event. Abort boundaries prevent later mutation, remask, apply, and artifact work.

## Known limitations

Cancellation is process-local. Provider work that does not consume an `AbortSignal` may finish in the background after the coordinator stops awaiting it. There is no distributed cancellation, rollback, persistent registry, process supervisor, or transactional outbox.
