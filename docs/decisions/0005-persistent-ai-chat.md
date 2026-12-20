# Decision 0005: Persistent BYOK AI chat

- **Status:** Accepted
- **Date:** 2026-12-20

## Decisions

- Persist account-owned conversations and user/assistant messages in Postgres. Users can create, rename, and delete chats; deleting a conversation deletes its messages.
- Persist a per-user custom instruction string. Compose it with application-provided factuality and safety instructions so the user setting supplements the baseline.
- Continue using the existing provider/model adapters. API keys remain ephemeral, are sent in the turn request body, and are never written to conversation records.
- Let a user explicitly include the current editor draft and select Career Library entries for an individual turn. Show the selected context before sending. The app sends those selected items to the provider but does not duplicate them in the transcript.
- Keep this slice conversational. Do not give the model tools to read project state or mutate variants. Tool access will be designed separately with read-only operations first and previews/confirmation for writes.
- Send bounded recent conversation history to the provider. Preserve the full transcript in the app so context can be selected through an explicit future history-management feature.

## Consequences

- Chat text and custom instructions are personal data stored in Postgres and cascade on account deletion.
- Providers receive the current chat turn and prior turns needed for context, plus only the resume/library items selected for that turn. Provider-side privacy and retention remain outside app control.
- BYOK users must re-enter the API key after a browser reload. Persisting provider credentials would require a separate security design.
- The first conversational version had no streaming responses or agent tool calls. The follow-up tool-use decision defines the constrained app actions.
