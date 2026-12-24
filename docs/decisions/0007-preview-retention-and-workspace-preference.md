# Preview retention and last active variant

## Decision

- Keep every successful PDF preview by default. `COMPILE_RETAIN_ALL_PREVIEWS=false` switches to keeping the newest successful project preview and any PDF referenced by an active, unexpired share link.
- Associate previews with project and LaTeX source hash. A saved version can reuse an existing artifact with identical source, including across variants. Saving does not trigger a compile; the user still chooses when to compile.
- Keep compile request size and existing project, variant, version, and hourly compile limits configurable through environment variables.
- Store the last active variant per signed-in account and project in Postgres. On reopen, use it when that variant still exists, otherwise use the project's default variant.
- Store share-link tokens as authenticated ciphertext alongside their one-way lookup hash, allowing the owner to copy a link later without making old links expire. If its encryption key is changed, the owner can replace a link and copy the new URL; the old URL stops working at that point.

## Rationale

Keeping all generated PDFs makes returning to older saved content quick without running compilers on every save. Latest-only mode limits disk growth while preserving public links that are still valid. Server-side preference storage follows the user across browser sessions and devices and keeps one person's workspace state separate from another's.

Environment values are read at API startup. Changing them requires restarting or recreating the API container, but does not require rebuilding the image.
