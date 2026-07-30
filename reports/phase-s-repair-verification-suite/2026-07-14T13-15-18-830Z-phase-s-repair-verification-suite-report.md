# Phase S Repair Verification Suite Report

- Suite status: failed
- OK: false
- Required mode: true
- Configured endpoint: false
- Force remask mode: false
- RepairDraft verifier gate passed: true
- RepairDraft fixture suite passed: true
- Fixture approve cases: 1
- Fixture needs_review cases: 7
- Fixture reject cases: 4
- Fixture expected decisions observed: true
- Orchestrator status: failed_required_endpoint_missing
- Orchestrator final decision: failed_required_endpoint_missing
- Initial verifier decision: 
- Remask requested: false
- Remask validation OK: 
- RepairDraft checks OK: 
- Repair verifier called: false
- Repair verifier decision: 
- Repair verifier issue count: 0
- Patch dry run called: false
- Patch dry run decision: 
- Patch dry run issue count: 0
- Patch dry run changed files: 
- Temporary workspace apply called: false
- Temporary workspace apply decision: 
- Temporary workspace apply issue count: 0
- Temporary workspace apply changed files: 0
- Temporary workspace apply cleaned up: 
- Temporary workspace execution called: false
- Temporary workspace execution decision: 
- Temporary workspace execution issue count: 0
- Temporary workspace execution passed commands: 0
- Temporary workspace execution failed commands: 0
- Temporary workspace execution cleanup performed: false
- Ready for RunPod live validation: false
- Started at: 2026-07-14T13:15:17.827Z
- Finished at: 2026-07-14T13:15:18.830Z
- Duration ms: 1003

## Child Reports

- RepairDraft verifier gate: command=npm run test:repair-draft-verifier-gate, exitCode=0
- RepairDraft verifier fixtures: command=npm run report:repair-draft-verifier-negative-fixture-suite, exitCode=0, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/repair-draft-verifier-negative-fixture-suite/2026-07-14T13-15-18-552Z-repair-draft-verifier-negative-fixture-suite.json
- Orchestrator: command=npm run worker:orchestrator-smoke, exitCode=1, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/worker-backed-orchestrator-smoke/2026-07-14T13-15-18-781Z-worker-backed-orchestrator-smoke.json
