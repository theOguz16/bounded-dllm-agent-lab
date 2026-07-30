# Phase T Patch Dry-Run Suite Report

- Suite status: skipped
- OK: true
- Required mode: false
- Configured endpoint: false
- Force remask mode: false
- Patch dry-run gate passed: true
- Patch dry-run fixture suite passed: true
- Fixture ready_to_apply cases: 1
- Fixture needs_review cases: 11
- Fixture reject cases: 6
- Fixture expected decisions observed: true
- Orchestrator status: skipped
- Orchestrator final decision: skipped
- Initial verifier decision: 
- Remask requested: false
- Repair verifier called: false
- Repair verifier decision: 
- Patch dry-run called: false
- Patch dry-run decision: 
- Patch dry-run issue count: 0
- Patch dry-run changed files: 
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
- Started at: 2026-07-16T19:56:56.703Z
- Finished at: 2026-07-16T19:56:57.013Z
- Duration ms: 310

## Child Reports

- Patch dry-run gate: command=npm run test:patch-application-dry-run-gate, exitCode=0
- Patch dry-run fixtures: command=npm run report:patch-application-dry-run-fixture-suite, exitCode=0, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/patch-application-dry-run-fixture-suite/2026-07-16T19-56-56-906Z-patch-application-dry-run-fixture-suite.json
- Orchestrator: command=npm run worker:orchestrator-smoke, exitCode=0, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/worker-backed-orchestrator-smoke/2026-07-16T19-56-56-992Z-worker-backed-orchestrator-smoke.json
