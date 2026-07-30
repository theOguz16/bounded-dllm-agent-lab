# Runtime Events V1

`RuntimeEvent` uses the `bounded.runtime-event/v1` envelope. Every event carries a run, task, workspace, sequence, event ID, and timestamp. Events may reference the workspace revision committed before publication.

Supported lifecycle types are `run.started`, `workspace.created`, `workspace.status_changed`, `agent.started`, `agent.completed`, `mutation.proposed`, `mutation.rejected`, `observer.finding_recorded`, `verifier.completed`, `remask.requested`, `remask.completed`, `governance.decided`, `artifact.created`, `run.blocked`, `run.failed`, and `run.completed`.

Sequence numbers and one trace ID are generated at run scope and remain stable for that run. A workspace-backed success event is published only after its workspace update succeeds. Revisions may identify the current or an earlier revision, never a future revision.

The in-memory bus invokes subscribers in registration order. Non-critical subscriber failures are retained by `failures()` and delivery continues. A critical subscriber failure rejects `publish()` with `RUNTIME_EVENT_CRITICAL_SUBSCRIBER_FAILED`, stops delivery for that event, and is not republished as another failure event. Subscribers receive deeply frozen event objects.

This is a process-local lifecycle notification contract. It is not event sourcing, a persistent event store, a transactional outbox, distributed ordering, cross-process messaging, or a telemetry backend.
