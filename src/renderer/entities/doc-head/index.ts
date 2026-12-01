// Public API of entities/doc-head: the «Επικεφαλίδα:» picker of the moment a document is made.
// Import from here only (the architecture test rejects deep imports from other layers).
export { HEAD_PICK_HINT, HeadPick, type HeadPickProps } from './ui/HeadPick';
export { useHeadPick, type HeadPickState } from './model/useHeadPick';
