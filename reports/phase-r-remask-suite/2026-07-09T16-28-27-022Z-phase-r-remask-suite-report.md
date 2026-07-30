# Phase R Remask Suite Report

- Suite status: failed
- OK: false
- Required mode: true
- Configured endpoint: false
- Force remask mode: false
- Remask request builder passed: true
- Remask worker status: failed_required_endpoint_missing
- Remask worker validation passed: false
- Remask worker repairDraft checks passed: false
- Orchestrator status: failed_required_endpoint_missing
- Orchestrator force remask: false
- Orchestrator forced remask: false
- Orchestrator final decision: failed_required_endpoint_missing
- Verifier decision: 
- Remask requested: false
- Remask repairability: 
- Remask validation OK: 
- RepairDraft checks OK: 
- Repair verifier called: false
- Repair verifier decision: 
- Repair verifier issue count: 0
- Ready for RunPod live validation: false
- Started at: 2026-07-09T16:28:26.795Z
- Finished at: 2026-07-09T16:28:27.022Z
- Duration ms: 227

## Child Reports

- Remask request builder: command=npm run test:remask-request-builder, exitCode=0
- Remask worker: command=npm run worker:remask-smoke, exitCode=1, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/worker-backed-remask-smoke/2026-07-09T16-28-26-940Z-worker-backed-remask-smoke.json
- Orchestrator: command=npm run worker:orchestrator-smoke, exitCode=1, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/worker-backed-orchestrator-smoke/2026-07-09T16-28-27-013Z-worker-backed-orchestrator-smoke.json
