# Decision 0006: AI workspace tools

- **Status:** Accepted
- **Date:** 2026-12-20

## Decisions

- Provide an explicit server-side allowlist for listing variants, listing a variant's history, reading a saved version, and comparing two saved versions. Tool arguments are validated and all access is scoped to the signed-in user's selected project.
- Use a provider-independent constrained JSON tool-call protocol in this first tool slice. The model can request only the named operations; the application executes and validates them. This keeps the same behavior across the existing provider adapters without adding SDKs or dependencies.
- Allow the model to prepare a new variant proposal. Store it as a pending action with its source variant/head, target name, version message, and proposed LaTeX. Do not change Git refs until the user reviews the diff and confirms.
- On confirmation, recheck project ownership and the source head, then create the new branch and save its initial version with the existing JGit version store. If the source has changed, mark the proposal stale and ask for a new one.
- Keep merge, applying changes to another existing variant, and compilation out of this tool set. They need separate product and confirmation flows.
- Do not log tool inputs, outputs, resume source, or pending proposal content.

## Consequences

- The model's JSON is treated as an untrusted request, not as authorization. Unknown tools or invalid arguments fail closed.
- Tool-call compatibility depends on the provider following the documented JSON envelope; ordinary text responses are still accepted as final answers.
- A pending proposal contains personal resume content and is stored in Postgres until confirmed, discarded, or its parent conversation/account is deleted. A later cleanup policy may expire old pending proposals.
- Git and Postgres cannot share one transaction. Confirmation uses JGit's branch and save safeguards; a failure between branch creation and initial save may leave an empty new branch for the user to remove.
