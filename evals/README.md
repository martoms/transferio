# Evaluating an implementation

Run `pnpm run eval` from the repository root. It checks each OpenSpec scenario against the [verification matrix](verified-text.json) and fails on missing, stale or duplicate mappings. A mapping describes how to obtain evidence. It is not a passing test result.

The checker reads all capabilities in the active `add-verified-text-transfer` change, then checks `add-resumable-files` against its [file matrix](files.json). After archival it checks each matrix against its own released capabilities. Keep those scopes in `tools/check-evidence.mjs` aligned with the changes. Fenced examples do not count as scenarios.

For a reproducible coding task, start from the parent revision of the feature under review. Give the implementer the scenario and public contract, keep the verification method unchanged, and use only synthetic data. Score the resulting diff against the same tests as a human change. Keep the first attempt separate from retries.

Record the scenario ID, revision, expected behavior, command or device, observed result, attempts and remaining limitations in the PR. Redact all connection details. Repeat interrupted transfers and consent checks before release. A missing device is a skipped check.

## First regression exercises

- **PAIR-004**. Leave one participant unconfirmed. A send action must be unavailable. A direct protocol message must also be rejected.
- **TEXT-005**. Deny clipboard writes. The original text stays selectable. A success message is a failure.
- **PRIV-001**. Exchange a unique synthetic string. Check reload, browser storage and signaling requests for traces. Never record a real user's clipboard or files.
