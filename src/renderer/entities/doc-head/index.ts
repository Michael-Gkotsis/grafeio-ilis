// Public API of entities/doc-head: the «Επικεφαλίδα:» picker of the moment a document is made.
// Import from here only (the architecture test rejects deep imports from other layers).
export { HEAD_PICK_HINT, HeadPick, type HeadPickProps } from './ui/HeadPick';
export { useHeadPick, type HeadPickState } from './model/useHeadPick';
// The header designer parts (PB.1b: moved from pages/settings/ui/heads so «Ρυθμίσεις › Επικεφαλίδες εγγράφων» and the
// wizard «Πρώτο άνοιγμα» draw the same paper, panel and piece views).
export { Commit, type CommitProps } from './ui/Commit';
export { HeadPaper, type HeadPaperProps } from './ui/HeadPaper';
export { ItemPanel } from './ui/ItemPanel';
export { ItemView, type ItemViewProps } from './ui/ItemView';
export { Sample } from './ui/Sample';
export { useZonesEdit, type HeadEdit, type HeadPickAt, type ZonesCommit } from './model/useZonesEdit';
export { useHeadImg } from './model/useHeadImg';
export { HEAD_FORMS, formLabel, usedBy } from './model/headsView';
