# Decision 0004: Private career library

- **Status:** Accepted
- **Date:** 2026-12-20

## Decisions

- Store reusable career information as owner-scoped entries with a category, title, and free-form content. This supports facts and notes that do not fit a fixed resume schema and can later be reused across resumes, cover letters, and recruiter communications.
- Keep the library independent of resume projects and Git variants. Entries are personal source material; a later feature can explicitly select and copy them into generated or edited documents.
- Resolve the owner from the signed-in Google identity on every operation. SQL reads, updates, and deletes include the owner ID, and account deletion cascades to these entries.
- Use the existing Postgres/JdbcTemplate stack and add no new persistence dependency.
- The initial slice supports create, list, edit, and delete. Persistent AI chat, system prompt settings, and AI access to the library are separate follow-up slices.

## Consequences

- The category is a short string rather than a database enum so the set can grow without a schema migration. The UI supplies common categories and an “other” choice.
- Content is personal data. It must not be copied into logs, metrics, traces, or error messages.
- The schema has no document references yet, so linking entries to a specific resume or company application remains an explicit future design decision.
