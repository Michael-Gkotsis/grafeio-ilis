// Public API of widgets/sources-alert: the «Αρχεία Excel» alert of «Σήμερα» and the status of the files.
// Import from here only (the architecture test rejects deep imports from other layers).
export { SourcesAlert } from './ui/SourcesAlert';
export { useSourceStatus, type SourcesState } from './model/useSourceStatus';
export { base } from './model/view';
export { usePaper, type PaperNow } from './model/usePaper';
export { PaperNote, PaperBadge } from './ui/PaperNote';
