/**
 * Tiny layout utility classes used by server-rendered pages instead of inline
 * `style="..."` attributes, so the CSP can drop `'unsafe-inline'` from
 * `style-src`. Shared by the screen shell and the canvas page.
 */
export const UTILITY_CSS = `
  .u-m-0 { margin: 0; }
  .u-mt-4px { margin-top: 4px; }
  .u-mt-16px { margin-top: 16px; }
  .u-mt-24px { margin-top: 24px; }
  .u-mt-space-2 { margin-top: var(--space-2); }
  .u-mb-4px { margin-bottom: 4px; }
  .u-mb-12px { margin-bottom: 12px; }
  .u-mb-16px { margin-bottom: 16px; }
  .u-mb-space-3 { margin-bottom: var(--space-3); }
  .u-mt-neg6-mb12 { margin: -6px 0 12px; }
  .u-hint-flush { margin: var(--space-0) 0 0; }
  .u-p-0 { padding: 0; }
  .u-list-none { list-style: none; }
  .u-gap-4px { gap: 4px; }
  .u-gap-16px { gap: 16px; }
  .u-items-start { align-items: flex-start; }
  .u-items-end { align-items: flex-end; }
  .u-min-w-0 { min-width: 0; }
  .u-flex-1-220 { flex: 1 1 220px; }
  .u-flex-1-240 { flex: 1 1 240px; }
  .u-max-w-320 { max-width: 320px; }
  .u-max-w-420 { max-width: 420px; }
  .u-grid-auto-220 { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: var(--space-3); }
  .u-row-start-gap-16 { align-items: flex-start; gap: var(--space-4); }
  .u-row-gap-8-mb-4 { gap: var(--space-2); margin-bottom: var(--space-1); }
  .u-plan-title { font-size: 24px; margin: 0; letter-spacing: -0.02em; }
  .u-amber-note { color: var(--amber); margin-top: var(--space-2); }
  .u-progress-zero { width: 0%; }
  .u-field-label-block { display: block; font-size: 11px; color: var(--muted); margin-bottom: var(--space-1); }
  .dot-accent { background: var(--accent); }
  .dot-success { background: var(--success); }
  .dot-warning { background: var(--warning); }
  .dot-purple { background: var(--purple); }
  .dot-cyan { background: var(--cyan); }
  .dot-muted { background: var(--muted); }
`;
