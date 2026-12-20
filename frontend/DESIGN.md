# Dashboard design contract

## Direction

- Treat the signed-in workspace as a desktop workbench that fills the available viewport.
- Use a quiet light palette, clear text hierarchy, compact controls, and fine borders to keep the resume itself central.
- Keep source, PDF, and tools in one workspace. Let panels use the available screen width and height instead of fixed canvas heights.
- Use color for actions and status. Avoid decorative gradients, oversized headers, and ornamental dashboard cards.

## Color configuration

All interface colors are CSS custom properties in the first `:root` block of `src/style.css`. Update those values to retheme the application. Component styles should use semantic variables.

## Workspace behavior

- Keep the PDF visible beside the active work panel on wide screens.
- The work panel can switch between LaTeX and AI chat, close, reopen, and resize next to the PDF.
- The optional tools panel opens beside the document workspace and can be closed without losing its contents. Its compact tool switcher keeps history, library, sharing, AI tailoring, and ATS checks in the same workspace.
- Save panel mode, open state, and widths in browser-local storage. These are local display preferences, not account data.
- On small screens, stack the work panel and PDF so both remain usable without narrow columns.
- Keep advanced tools available in an optional workspace panel and disclose them on request.

## Interaction and copy

- Prefer plain task language already used by the product: “Save version”, “Restore”, and “Apply to another variant”.
- Make loading, saved, queued, failed, and conflict states visible near the action that caused them.
- Keep every panel control usable with keyboard and pointer input, with a visible focus style.
- Respect reduced-motion preferences. Motion should explain panel changes and stay brief.
- Use lists for comparable items such as versions and variants; use grouped surfaces when content differs.

## Review before calling a slice done

- Check the rendered interface at desktop and narrow widths.
- Use the main edit, compile, save, chat, history, and variant paths with keyboard and pointer input.
- Check empty, loading, error, and success states, along with reduced motion and visible focus.
- Compare screenshots with the approved direction and revise generic or inconsistent details.
