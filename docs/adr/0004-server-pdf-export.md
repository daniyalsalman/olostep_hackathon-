# ADR 0004: Server-side PDF export

- Status: Accepted
- Date: 2026-12-13

## Context

Reports are immutable snapshots with JSON and CSV exports. The only PDF option was the browser's
print dialog, which depends on a user opening the report page and choosing a printer destination.
The product needs a direct PDF download and a format that can later be linked from scheduled report
emails.

## Decision

Render PDFs in the web server from the already-authorized report snapshot. Pin `pdf-lib` to exact
version `1.17.1`; it is a JavaScript PDF writer that runs in Node without a headless browser or a
native system package. Keep rendering in the web app because the PDF endpoint already performs the
member and workspace authorization before accessing the snapshot. The PDF generator must not query
metrics or recompute report data.

The PDF uses standard Helvetica fonts and normalizes unsupported Unicode to printable characters.
The interactive print view remains available for users who need browser-rendered styling.

## Consequences

- The API offers `format=pdf`; it exports the exact snapshot used by JSON and CSV.
- The export is available only to workspace members and only when the report is ready.
- The generated file is a compact paginated report; it does not contain rendered charts or embedded
  custom fonts.
- A Node PDF library avoids browser binaries and their deployment/runtime cost. The pinned version
  and package lock make the dependency reproducible.
