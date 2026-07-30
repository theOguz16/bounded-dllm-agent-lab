# Phase Q Verifier Suite Report

- Suite status: failed
- OK: false
- Required mode: true
- Configured endpoint: false
- Deterministic verifier gate test passed: true
- Negative fixture suite passed: true
- Negative fixture decisions observed: true
- Orchestrator status: failed_required_endpoint_missing
- Planner validation passed: false
- Coder validation passed: false
- Verifier called: false
- Verifier decision: 
- Verifier issue count: 0
- Remask requested: false
- Remask repairability: 
- Remask validation OK: 
- RepairDraft checks OK: 
- Final decision: failed_required_endpoint_missing
- Ready for RunPod live validation: false
- Started at: 2026-07-09T18:36:30.704Z
- Finished at: 2026-07-09T18:36:30.984Z
- Duration ms: 280

## Verifier Negative Fixtures

- Status: completed
- OK: true
- Total: 6
- Passed: 6
- Failed: 0
- Approve cases: 1
- Needs review cases: 3
- Reject cases: 2
- Expected decisions observed: true
- Report path: /Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/verifier-negative-fixture-suite/2026-07-09T18-36-30-883Z-verifier-negative-fixture-suite.json

## Child Reports

- Deterministic verifier gate: command=npm run test:deterministic-verifier-gate, exitCode=0
- Verifier negative fixtures: command=npm run report:verifier-negative-fixture-suite, exitCode=0, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/verifier-negative-fixture-suite/2026-07-09T18-36-30-883Z-verifier-negative-fixture-suite.json
- Orchestrator: command=npm run worker:orchestrator-smoke, exitCode=1, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/worker-backed-orchestrator-smoke/2026-07-09T18-36-30-971Z-worker-backed-orchestrator-smoke.json
