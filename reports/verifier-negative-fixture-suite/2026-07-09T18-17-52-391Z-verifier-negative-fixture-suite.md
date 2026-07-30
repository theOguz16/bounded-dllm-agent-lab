# Verifier Negative Fixture Suite

- Suite status: completed
- OK: true
- Total: 6
- Passed: 6
- Failed: 0
- Approve cases: 1
- Needs review cases: 3
- Reject cases: 2
- Expected decisions observed: true
- Started at: 2026-07-09T18:17:52.388Z
- Finished at: 2026-07-09T18:17:52.391Z
- Duration ms: 3

## Cases

### verifier-approve-safe-helper

- Expected decision: approve
- Actual decision: approve
- OK: true
- Issue codes: 
- Finding role: verifier
- Finding target: verifierFinding
- Finding summary: Deterministic verifier approved coder patchDraft.

### verifier-needs-review-missing-proposed-patch

- Expected decision: needs_review
- Actual decision: needs_review
- OK: true
- Issue codes: missing_proposed_patch
- Finding role: verifier
- Finding target: verifierFinding
- Finding summary: Deterministic verifier returned needs_review for coder patchDraft.

### verifier-needs-review-scope-violation

- Expected decision: needs_review
- Actual decision: needs_review
- OK: true
- Issue codes: scope_violation
- Finding role: verifier
- Finding target: verifierFinding
- Finding summary: Deterministic verifier returned needs_review for coder patchDraft.

### verifier-reject-forbidden-file

- Expected decision: reject
- Actual decision: reject
- OK: true
- Issue codes: scope_violation, forbidden_file_touch
- Finding role: verifier
- Finding target: verifierFinding
- Finding summary: Deterministic verifier returned reject for coder patchDraft.

### verifier-reject-unsafe-patch-content

- Expected decision: reject
- Actual decision: reject
- OK: true
- Issue codes: unsafe_patch_content
- Finding role: verifier
- Finding target: verifierFinding
- Finding summary: Deterministic verifier returned reject for coder patchDraft.

### verifier-needs-review-low-confidence

- Expected decision: needs_review
- Actual decision: needs_review
- OK: true
- Issue codes: low_confidence
- Finding role: verifier
- Finding target: verifierFinding
- Finding summary: Deterministic verifier returned needs_review for coder patchDraft.
