# Temporary Workspace Execution Verifier Fixture Suite

- Suite name: phase-v-temporary-workspace-execution-verifier-fixture-suite
- OK: true
- Total: 24
- Passed: 24
- Failed: 0
- temp_validation_passed cases: 3
- temp_validation_failed cases: 3
- temp_validation_needs_review cases: 18
- All expected decisions observed: true

## Cases

caseId | expected | actual | passed | issueCodes | commands | command passes | command failures | timeouts | truncations | durationMs
--- | --- | --- | --- | --- | --- | --- | --- | --- | --- | ---
temp-validation-passed-single-command | temp_validation_passed | temp_validation_passed | true |  | 1 | 1 | 0 | 0 | 0 | 58
temp-validation-passed-multiple-commands | temp_validation_passed | temp_validation_passed | true |  | 2 | 2 | 0 | 0 | 0 | 116
temp-validation-passed-expected-non-zero | temp_validation_passed | temp_validation_passed | true |  | 1 | 1 | 0 | 0 | 0 | 37
temp-validation-failed-unexpected-non-zero | temp_validation_failed | temp_validation_failed | true | validation_command_failed | 1 | 0 | 1 | 0 | 0 | 38
temp-validation-failed-timeout | temp_validation_failed | temp_validation_failed | true | validation_command_timeout | 1 | 0 | 1 | 1 | 0 | 31
temp-validation-failed-launch | temp_validation_failed | temp_validation_failed | true | validation_command_launch_failed | 1 | 0 | 1 | 0 | 0 | 21
temp-validation-needs-review-temp-apply-not-ready | temp_validation_needs_review | temp_validation_needs_review | true | temp_apply_not_ready | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-workspace-cleaned | temp_validation_needs_review | temp_validation_needs_review | true | temp_workspace_already_cleaned | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-workspace-missing | temp_validation_needs_review | temp_validation_needs_review | true | temp_workspace_missing | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-workspace-not-directory | temp_validation_needs_review | temp_validation_needs_review | true | temp_workspace_not_directory | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-workspace-outside-temp-root | temp_validation_needs_review | temp_validation_needs_review | true | workspace_outside_temp_root | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-no-commands | temp_validation_needs_review | temp_validation_needs_review | true | no_validation_commands | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-too-many-commands | temp_validation_needs_review | temp_validation_needs_review | true | too_many_validation_commands | 0 | 0 | 0 | 0 | 0 | 2
temp-validation-needs-review-unsafe-executable | temp_validation_needs_review | temp_validation_needs_review | true | unsafe_executable | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-executable-not-allowlisted | temp_validation_needs_review | temp_validation_needs_review | true | executable_not_allowed | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-invalid-args | temp_validation_needs_review | temp_validation_needs_review | true | invalid_command_args | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-null-byte-argument | temp_validation_needs_review | temp_validation_needs_review | true | unsafe_command_argument | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-invalid-timeout | temp_validation_needs_review | temp_validation_needs_review | true | invalid_command_timeout | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-timeout-above-maximum | temp_validation_needs_review | temp_validation_needs_review | true | invalid_command_timeout | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-invalid-expected-exit-codes | temp_validation_needs_review | temp_validation_needs_review | true | invalid_expected_exit_codes | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-unsafe-environment-key | temp_validation_needs_review | temp_validation_needs_review | true | unsafe_environment_key | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-invalid-environment-value | temp_validation_needs_review | temp_validation_needs_review | true | invalid_environment_value | 0 | 0 | 0 | 0 | 0 | 0
temp-validation-needs-review-stdout-truncation | temp_validation_needs_review | temp_validation_needs_review | true | validation_output_truncated | 1 | 1 | 0 | 0 | 1 | 62
temp-validation-needs-review-stderr-truncation | temp_validation_needs_review | temp_validation_needs_review | true | validation_output_truncated | 1 | 1 | 0 | 0 | 1 | 57
