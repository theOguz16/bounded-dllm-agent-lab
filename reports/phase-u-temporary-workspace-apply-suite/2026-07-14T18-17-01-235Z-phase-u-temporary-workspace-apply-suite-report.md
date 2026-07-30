# Phase U Temporary Workspace Apply Suite Report

- Suite status: failed
- OK: false
- Required mode: true
- Configured endpoint: false
- Force remask mode: false
- Temporary workspace apply gate passed: true
- Fixture suite passed: true
- Fixture temp_apply_ready cases: 2
- Fixture temp_apply_needs_review cases: 7
- Fixture temp_apply_rejected cases: 10
- Fixture expected decisions observed: true
- Orchestrator status: failed_required_endpoint_missing
- Orchestrator final decision: failed_required_endpoint_missing
- Verifier called: false
- Verifier decision: 
- Remask requested: false
- Repair verifier called: false
- Repair verifier decision: 
- Patch dry-run called: false
- Patch dry-run decision: 
- Temporary workspace apply called: false
- Temporary workspace apply decision: 
- Temporary workspace apply changed files: 0
- Temporary workspace apply cleaned up: 
- Temporary workspace execution called: false
- Temporary workspace execution decision: 
- Temporary workspace execution issue count: 0
- Temporary workspace execution passed commands: 0
- Temporary workspace execution failed commands: 0
- Temporary workspace execution cleanup performed: false
- Ready for RunPod live validation: false
- Started at: 2026-07-14T18:17:00.951Z
- Finished at: 2026-07-14T18:17:01.234Z
- Duration ms: 283

## Child Reports

- Temporary workspace apply gate: command=npm run test:temporary-workspace-apply-gate, exitCode=0
- Temporary workspace apply fixtures: command=npm run report:temporary-workspace-apply-fixture-suite, exitCode=0, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/temporary-workspace-apply-fixture-suite/2026-07-14T18-17-01-135Z-temporary-workspace-apply-fixture-suite.json
- Orchestrator: command=npm run worker:orchestrator-smoke, exitCode=1, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/worker-backed-orchestrator-smoke/2026-07-14T18-17-01-220Z-worker-backed-orchestrator-smoke.json
