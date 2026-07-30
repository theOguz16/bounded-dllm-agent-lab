# Patch Application Dry-Run Fixture Suite

- Suite status: completed
- OK: true
- Total: 18
- Passed: 18
- Failed: 0
- ready_to_apply cases: 1
- needs_review cases: 11
- reject cases: 6
- allExpectedDecisionsObserved: true
- Started at: 2026-07-13T10:25:49.928Z
- Finished at: 2026-07-13T10:25:49.940Z
- Duration ms: 12

## Cases

caseId | expected | actual | passed | issueCodes | changedFiles
--- | --- | --- | --- | --- | ---
patch-dry-run-ready-valid-approved-repair-draft | ready_to_apply | ready_to_apply | true |  | 1
patch-dry-run-needs-review-empty-repair-claims | needs_review | needs_review | true | empty_repair_claims, touched_file_without_repair_claim | 0
patch-dry-run-needs-review-missing-repair-draft-claim | needs_review | needs_review | true | missing_repair_draft_claim, touched_file_without_repair_claim | 0
patch-dry-run-needs-review-missing-file | needs_review | needs_review | true | missing_repair_file, touched_file_without_repair_claim | 0
patch-dry-run-needs-review-missing-proposed-patch | needs_review | needs_review | true | missing_repair_proposed_patch | 0
patch-dry-run-needs-review-invalid-proposed-patch | needs_review | needs_review | true | invalid_repair_proposed_patch | 0
patch-dry-run-needs-review-missing-original-file-content | needs_review | needs_review | true | missing_original_file_content | 0
patch-dry-run-needs-review-claim-outside-touched-files | needs_review | needs_review | true | repair_claim_outside_touched_files, touched_file_without_repair_claim | 1
patch-dry-run-needs-review-touched-file-without-repair-claim | needs_review | needs_review | true | touched_file_without_repair_claim | 1
patch-dry-run-needs-review-allowed-files-scope-violation | needs_review | needs_review | true | scope_violation, scope_violation | 1
patch-dry-run-needs-review-proposed-patch-too-large | needs_review | needs_review | true | proposed_patch_too_large | 1
patch-dry-run-needs-review-no-op-patch | needs_review | needs_review | true | no_op_patch | 0
patch-dry-run-reject-non-remask-mutation | reject | reject | true | not_remask_repair_draft | 1
patch-dry-run-reject-non-repair-draft-target | reject | reject | true | not_repair_draft_target | 1
patch-dry-run-reject-missing-repair-verifier-approval | reject | reject | true | missing_repair_verifier_approval | 1
patch-dry-run-reject-repair-verifier-needs-review | reject | reject | true | repair_verifier_not_approved | 1
patch-dry-run-reject-forbidden-file | reject | reject | true | scope_violation, forbidden_file_touch, scope_violation, forbidden_file_touch | 1
patch-dry-run-reject-unsafe-proposed-patch | reject | reject | true | unsafe_repair_patch_content | 1
