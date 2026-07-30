# Phase R Remask Suite Report

- Suite status: failed
- OK: false
- Required mode: true
- Configured endpoint: false
- Remask request builder passed: true
- Remask worker status: failed_required_endpoint_missing
- Remask worker validation passed: false
- Remask worker repairDraft checks passed: false
- Orchestrator status: failed_required_endpoint_missing
- Orchestrator final decision: failed_required_endpoint_missing
- Verifier decision: 
- Remask requested: false
- Remask repairability: 
- Remask validation OK: 
- RepairDraft checks OK: 
- Ready for RunPod live validation: false
- Started at: 2026-07-08T13:03:29.263Z
- Finished at: 2026-07-08T13:03:29.511Z
- Duration ms: 248

## Child Reports

- Remask request builder: command=npm run test:remask-request-builder, exitCode=0
- Remask worker: command=npm run worker:remask-smoke, exitCode=1, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/worker-backed-remask-smoke/2026-07-08T13-03-29-419Z-worker-backed-remask-smoke.json
- Orchestrator: command=npm run worker:orchestrator-smoke, exitCode=1, report=/Users/oguzhanuyar/Desktop/bounded-dllm-agent-lab/reports/worker-backed-orchestrator-smoke/2026-07-08T13-03-29-503Z-worker-backed-orchestrator-smoke.json
