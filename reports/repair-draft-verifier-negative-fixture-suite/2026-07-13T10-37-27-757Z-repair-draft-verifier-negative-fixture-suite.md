# RepairDraft Verifier Negative Fixture Suite

- Suite status: completed
- OK: true
- Total: 12
- Passed: 12
- Failed: 0
- Approve cases: 1
- Needs review cases: 7
- Reject cases: 4
- allExpectedDecisionsObserved: true
- Started at: 2026-07-13T10:37:27.746Z
- Finished at: 2026-07-13T10:37:27.756Z
- Duration ms: 10

## Cases

caseId | expected | actual | passed | issueCodes
--- | --- | --- | --- | ---
repair-draft-approve-safe-helper | approve | approve | true | 
repair-draft-needs-review-missing-proposed-patch | needs_review | needs_review | true | missing_repair_proposed_patch
repair-draft-needs-review-missing-addresses-issue-codes | needs_review | needs_review | true | missing_addressed_issue_codes, required_issue_code_not_addressed
repair-draft-needs-review-required-issue-code-not-addressed | needs_review | needs_review | true | required_issue_code_not_addressed
repair-draft-needs-review-claim-outside-touched-files | needs_review | needs_review | true | repair_claim_outside_touched_files, touched_file_without_repair_claim
repair-draft-needs-review-touched-file-without-claim | needs_review | needs_review | true | touched_file_without_repair_claim
repair-draft-needs-review-low-confidence | needs_review | needs_review | true | low_confidence
repair-draft-needs-review-allowed-files-scope-violation | needs_review | needs_review | true | scope_violation, scope_violation
repair-draft-reject-forbidden-file | reject | reject | true | scope_violation, forbidden_file_touch, scope_violation, forbidden_file_touch
repair-draft-reject-unsafe-patch-content | reject | reject | true | unsafe_repair_patch_content
repair-draft-reject-non-remask-mutation | reject | reject | true | not_remask_repair_draft
repair-draft-reject-non-repair-draft-target | reject | reject | true | not_repair_draft_target
