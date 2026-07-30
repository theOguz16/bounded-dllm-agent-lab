# Worker-Backed Orchestrator Smoke

- Suite: phase-p-worker-backed-orchestrator-smoke
- Case: phase-p-orchestrator-safe-helper
- Configured endpoint: false
- Status: failed_required_endpoint_missing
- OK: false
- Final decision: failed_required_endpoint_missing
- Decision reason: WORKER_ORCHESTRATOR_UPSTREAM_URL is not configured.
- Force remask mode: false
- Planner called: false
- Planner validation OK: false
- Planner validation blocked: true
- Coder called: false
- Coder validation OK: false
- Coder validation blocked: true
- Verifier called: false
- Verifier forced remask: false
- Verifier decision: 
- Verifier issue count: 0
- Remask called: false
- Remask requested: false
- Remask repairability: 
- Remask validation OK: 
- Remask validation blocked: 
- RepairDraft checks OK: 
- Repair verifier called: false
- Repair verifier decision: 
- Repair verifier issue count: 0
- Patch dry run called: false
- Patch dry run decision: 
- Patch dry run issue count: 0
- Temporary workspace apply called: false
- Temporary workspace apply decision: 
- Temporary workspace apply issue count: 0
- Temporary workspace apply changed files: 0
- Temporary workspace apply cleaned up: 
- Temporary workspace execution called: false
- Temporary workspace execution decision: 
- Temporary workspace execution cleanup performed: false
- Remask issue count: 0
- Planner mutation summary: 
- Coder mutation summary: 
- Planner touched files: 
- Coder touched files: 
- Verifier finding summary: 
- Remask request summary: 
- RepairDraft summary: 

## Issues

- planner: No issues.
- coder: No issues.
- verifier: No issues.
- remask: No issues.

## Verifier

- Called: false
- Decision: 
- Issue count: 0
- Finding summary: 

### Verifier Issues

- verifier: No issues.


## Remask

- Called: false
- Requested: false
- Repairability: 
- Validation OK: 
- Validation blocked: 
- RepairDraft checks OK: 
- Issue count: 0
- Request summary: 
- RepairDraft summary: 
- Request touched files: 
- RepairDraft touched files: 

### Remask Issues

- remask: No issues.
- remask validation: No issues.
- remask repairDraft checks: No issues.

## Repair Verifier

- Called: false
- Decision: 
- Issue count: 0
- Finding summary: 
- Issue codes: 
- Final repair decision: failed_required_endpoint_missing

### Repair Verifier Issues

- repair verifier: No issues.

## Patch Dry Run

- Called: false
- Decision: 
- Issue count: 0
- Changed files: 
- Added lines: 
- Removed lines: 
- Final decision: failed_required_endpoint_missing

### Patch Dry Run Issues

- patch dry run: No issues.

### First Patch Dry Run Diff Preview

```diff

```

## Temporary Workspace Apply

- Called: false
- Decision: 
- Issue count: 0
- Changed files: 0
- Cleaned up: 
- Temp workspace path: 
- Final decision: failed_required_endpoint_missing

### Temporary Workspace Apply Issues

- temporary workspace apply: No issues.

### First Applied File Diff Preview

```diff

```

## Temporary Workspace Execution Verification

- Called: false
- Decision: 
- Issue count: 0
- Command count: 0
- Passed commands: 0
- Failed commands: 0
- Timed-out commands: 0
- Truncated outputs: 0
- Execution duration ms: 0
- Cleanup attempted: false
- Cleanup performed: false
- Cleanup error: 
- First command executable: 
- First command args: 
- First command exit code: 
- First command stdout: 
- First command stderr: 
- Final decision: failed_required_endpoint_missing

### Temporary Workspace Execution Issues

- temporary workspace execution: No issues.

## Agent Event Ledger

- Created: false
- Evidence complete: false
- Run ID: 
- Event count before Shadow: 0
- Event count after Shadow: 0
- Event count after Governance: 0
- Event count after Admin: 0
- Event count after Router: 0
- Root hash before Shadow: 
- Root hash after Shadow: 
- Root hash after Governance: 
- Root hash after Admin: 
- Root hash after Router: 
- Actor/action sequence: 

## Accountability Trace

- Pre-Shadow trace decision: 
- Pre-Shadow trace hash: 
- Finding count: 0
- Warning count: 0
- Error count: 0
- Planned file count: 0
- Proposed file count: 0
- Unplanned proposed file count: 0
- Repair count: 0
- Remask count: 0
- Execution terminal decision: 

## Shadow Observer

- Configured: false
- Required: false
- Called: false
- Adapter decision: 
- Validation decision: 
- Required satisfied: true
- Risk level: 
- Risk score: 
- Confidence score: 
- Recommendation: 
- Finding count: 0
- Observation hash: 
- Response-content hash: 
- Input tokens: 
- Output tokens: 
- Total tokens: 
- Issue codes: 

## Post-Shadow Audit State

- Shadow event appended: false
- Post-Shadow ledger decision: 
- Post-Shadow root hash: 
- Post-Shadow trace decision: 
- Post-Shadow trace hash: 
- Final Phase V decision: failed_required_endpoint_missing
- Shadow stage decision: shadow_not_called

## Deterministic Governance

- Evaluated: false
- Decision: 
- Risk class: 
- Trace hash: 
- Observation hash: 
- Policy hash: 
- Governance hash: 
- Triggered-rule count: 0
- Terminate-rule count: 0
- Escalation-rule count: 0
- Replan-rule count: 0
- Repair-rule count: 0
- Reason codes: 
- Issue codes: 
- Governor event appended: false

## Admin Invocation Policy
- Mode: conditional
- Evaluated: false
- Validation decision: 
- Invocation decision: 
- Skip kind: 
- Clean path: false
- Auto-continue without Admin eligible: false
- Policy hash: 
- Assessment hash: 
- Reason codes: 
- Trigger codes: 
- Invocation-policy event appended: false
- Admin call avoided: false
- A policy skip is not an Admin approval. It is a deterministic decision that Admin semantic adjudication is unnecessary for this evidence state.

## Admin Agent

- Configured: false
- Required: false
- Called: false
- Skipped by policy: false
- Resolution kind: unresolved
- Call avoided: false
- Adapter decision: 
- Validation decision: 
- Required satisfied: true
- Governance decision: 
- Admin decision: 
- Risk level: 
- Risk score: 
- Confidence score: 
- Finding count: 0
- Admin decision hash: 
- Response-content hash: 
- Input tokens: 
- Output tokens: 
- Total tokens: 
- Issue codes: 
- Admin event appended: false

## Post-Governance Audit State

- Event count: 0
- Ledger root hash: 
- Ledger-verification decision: 
- Trace decision: 
- Trace hash: 
- Finding count: 0

## Post-Admin Audit State

- Event count: 0
- Ledger root hash: 
- Ledger-verification decision: 
- Trace decision: 
- Trace hash: 
- Finding count: 0
- Phase V final decision: failed_required_endpoint_missing
- Shadow stage decision: shadow_not_called
- Governance stage decision: governance_not_evaluated
- Admin stage decision: admin_not_called

## Risk-Based Approval Router

- Evaluated: false
- Required: false
- Required satisfied: true
- Validation decision: 
- Workflow route: 
- Risk class: 
- Phase V final decision: 
- Shadow stage decision: 
- Governance decision: 
- Admin stage decision: 
- Admin decision: 
- Trace hash: 
- Observation hash: 
- Governance hash: 
- Admin invocation mode: 
- Admin invocation decision: 
- Admin invocation policy hash: 
- Admin invocation assessment hash: 
- Admin resolution kind: unresolved
- Admin decision hash: 
- Policy hash: 
- Route hash: 
- Triggered-rule count: 0
- Repair-rule count: 0
- Replan-rule count: 0
- Human-rule count: 0
- Terminate-rule count: 0
- Deterministic authority preserved: false
- Auto-continue eligible: false
- Reason codes: 
- Issue codes: 
- Router event appended: false

## Post-Router Final Audit State

- Event count: 0
- Ledger root hash: 
- Ledger-verification decision: 
- Trace decision: 
- Trace hash: 
- Finding count: 0
- Final Phase V decision: failed_required_endpoint_missing
- Shadow stage decision: shadow_not_called
- Governance stage decision: governance_not_evaluated
- Admin stage decision: admin_not_called
- Router validation decision: approval_route_not_evaluated
- Workflow route: 

## Governed Change Artifact

- Evaluated: false
- Required: false
- Required satisfied: true
- Artifact decision: 
- Artifact built: false
- Apply eligible: false
- Change kind: 
- Mutation hash: 
- Changed-file count: 0
- Patch dry-run result hash: 
- Temporary-apply result hash: 
- Execution-verification result hash: 
- Pre-Shadow trace hash: 
- Observation hash: 
- Governance hash: 
- Admin decision hash: 
- Route hash: 
- Governance policy hash: 
- Router policy hash: 
- Final ledger root hash: 
- Final ledger event count: 0
- Governed artifact hash: 
- Eligibility reason codes: 
- Issue codes: 
- Duration (ms): 0

## Governed Change Freshness

- Evaluated: false
- Decision: 
- Artifact integrity verified: false
- Current snapshot hash: 
- Snapshot current: false
- Stale fields: 
- Reason codes: 
- Handoff eligible: false

Handoff eligibility is evidence only.
No repository application or handoff was executed.

## Controlled Apply Handoff

- Evaluated: false
- Applicable: false
- Configured: false
- Required: false
- Required satisfied: true
- Decision: 
- Handoff built: false
- Mutation hash: 
- Changed-file count: 0
- Governed artifact hash: 
- Current snapshot hash: 
- Repository identity hash: 
- Base revision hash: 
- Worktree state hash: 
- Constraints hash: 
- Consumption key: 
- Handoff hash: 
- External consumption registry required: false
- Issue codes: 
- Duration (ms): 0
- Apply executed: false
- Registry written: false
- Rollback prepared: false

## Controlled Apply Handoff Verification

- Evaluated: false
- Decision: 
- Consumption status: unknown
- Consumption status externally supplied: false
- Handoff integrity verified: false
- Artifact integrity verified: false
- Current snapshot hash: 
- Current mutation hash: 
- Stale fields: 
- Reason codes: 
- Execution eligible: false

No repository application was executed.

No consumption key was persisted or reserved.

Execution eligibility requires a future executor,
a fresh repository-state check, rollback preparation,
and a durable external consumption registry.

### Remask Raw Output Preview

```text

```

## Latency And Tokens

- planner latency ms: 
- planner prompt tokens: 
- planner completion tokens: 
- planner total tokens: 
- coder latency ms: 
- coder prompt tokens: 
- coder completion tokens: 
- coder total tokens: 
- remask latency ms: 
- remask prompt tokens: 
- remask completion tokens: 
- remask total tokens: 

## Planner Raw Output Preview

```text

```

## Coder Raw Output Preview

```text

```
