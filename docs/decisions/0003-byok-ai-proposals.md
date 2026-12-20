# Decision 0003: BYOK AI resume proposals

- **Status:** Accepted
- **Date:** 2026-12-20

## Decisions

- Resume tailoring is a user-triggered proposal based on the current LaTeX draft and a pasted job description. ATS readiness and keyword coverage remain deterministic, local checks.
- The first provider set is OpenAI, Gemini, Anthropic, OpenRouter, Groq, DeepSeek, Mistral, Together AI, Fireworks AI, Cerebras, and xAI. Providers use either a small native request adapter or a fixed OpenAI-compatible chat endpoint. Arbitrary provider URLs are not accepted, which keeps user input away from server-side request destinations.
- The user supplies the provider, model ID, and API key for each request. The browser keeps the key only in component memory; the API forwards it as an authentication header and does not persist or log it. Gemini keys are sent in a header rather than a query string.
- The UI can fetch a provider's model catalog through the API when that provider offers a fixed catalog endpoint. Catalog requests use the same ephemeral key handling as generation; users can still enter model IDs manually, including for providers without a catalog endpoint.
- The selected provider receives the resume and job description. The UI discloses this before generation and reminds users to review provider data-handling terms.
- The generated resume is returned as an unsaved proposal with a unified text diff. Only after the user reviews it can they create a separate variant and save the proposal there. The source variant is never automatically overwritten.
- The system prompt treats resume and job-description content as untrusted input and tells the model to preserve factual claims. This is guidance, not a guarantee; users must review the generated diff.
- Provider access uses Spring's existing HTTP client and fixed endpoints, with bounded request timeouts and sanitized error messages. No provider SDK dependency is added.

## Consequences

- Users pay and manage their own provider accounts and model availability. Model IDs and provider capabilities can change independently of this app.
- The API temporarily handles resume text and the user's key in memory to make the provider call. HTTPS is required for deployment; keys and resume content must remain excluded from access logs, metrics, traces, and exception details.
- Providers have different privacy, retention, and training policies. The app can disclose the transfer but cannot control provider-side handling.
- The adapter boundary allows additional providers to be added without changing proposal or Git versioning behavior.
