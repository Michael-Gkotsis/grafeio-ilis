// Public API of the real-preview widget: the preview of the same file the export writes.
//
// Purpose: re-exports `RealPreview` (used by Υπηρεσίες › ΦΡΟΥΡΑ and the check, and by ΗΚΑΙ) and the pure helpers for the test.
// Does NOT: hold code.
// Owner layer: renderer/widgets/real-preview.
// Why: one entry point per slice (CLAUDE.md).
// Covering test: test/architecture.test.ts (layers), test/real-preview.test.ts.
export { RealPreview, type RealPreviewProps } from './ui/RealPreview';
export { markCss, pagesIn } from './model/view';
