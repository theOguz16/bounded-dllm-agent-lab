# Temporary Workspace Apply Fixture Suite

- Suite status: completed
- OK: true
- Total: 19
- Passed: 19
- Failed: 0
- temp_apply_ready cases: 2
- temp_apply_needs_review cases: 7
- temp_apply_rejected cases: 10
- allExpectedDecisionsObserved: true
- Started at: 2026-07-16T14:52:48.240Z
- Finished at: 2026-07-16T14:52:48.279Z
- Duration ms: 39

## Cases

caseId | expected | actual | passed | issueCodes | appliedFileCount | changedFiles | cleanedUp
--- | --- | --- | --- | --- | --- | --- | ---
temp-apply-ready-valid-cleanup-true | temp_apply_ready | temp_apply_ready | true |  | 1 | 1 | true
temp-apply-ready-valid-cleanup-false | temp_apply_ready | temp_apply_ready | true |  | 1 | 1 | false
temp-apply-needs-review-missing-repair-draft-claim | temp_apply_needs_review | temp_apply_needs_review | true | missing_repair_draft_claim | 0 | 0 | false
temp-apply-needs-review-allowed-files-scope-violation | temp_apply_needs_review | temp_apply_needs_review | true | scope_violation | 0 | 0 | false
temp-apply-needs-review-missing-original-file-content | temp_apply_needs_review | temp_apply_needs_review | true | missing_original_file_content | 0 | 0 | false
temp-apply-needs-review-too-many-files | temp_apply_needs_review | temp_apply_needs_review | true | too_many_files | 0 | 0 | false
temp-apply-needs-review-proposed-patch-too-large | temp_apply_needs_review | temp_apply_needs_review | true | proposed_patch_too_large | 0 | 0 | false
temp-apply-needs-review-no-op-patch | temp_apply_needs_review | temp_apply_needs_review | true | no_op_patch | 0 | 0 | false
temp-apply-needs-review-missing-patch-dry-run-preview | temp_apply_needs_review | temp_apply_needs_review | true | missing_patch_dry_run_preview | 0 | 0 | false
temp-apply-reject-non-remask-mutation | temp_apply_rejected | temp_apply_rejected | true | not_remask_repair_draft | 0 | 0 | false
temp-apply-reject-non-repair-draft-target | temp_apply_rejected | temp_apply_rejected | true | not_repair_draft_target | 0 | 0 | false
temp-apply-reject-repair-verifier-not-approved | temp_apply_rejected | temp_apply_rejected | true | repair_verifier_not_approved | 0 | 0 | false
temp-apply-reject-patch-dry-run-not-ready | temp_apply_rejected | temp_apply_rejected | true | patch_dry_run_not_ready | 0 | 0 | false
temp-apply-reject-unsafe-absolute-file-path | temp_apply_rejected | temp_apply_rejected | true | unsafe_file_path, unsafe_file_path | 0 | 0 | false
temp-apply-reject-unsafe-parent-traversal-path | temp_apply_rejected | temp_apply_rejected | true | unsafe_file_path, unsafe_file_path | 0 | 0 | false
temp-apply-reject-git-path | temp_apply_rejected | temp_apply_rejected | true | unsafe_file_path, unsafe_file_path | 0 | 0 | false
temp-apply-reject-backslash-path | temp_apply_rejected | temp_apply_rejected | true | unsafe_file_path, unsafe_file_path | 0 | 0 | false
temp-apply-reject-forbidden-file | temp_apply_rejected | temp_apply_rejected | true | forbidden_file_touch | 0 | 0 | false
temp-apply-reject-temp-workspace-escape-attempt | temp_apply_rejected | temp_apply_rejected | true | unsafe_file_path, unsafe_file_path | 0 | 0 | false
