// Public API of features/esso-split: the switch «Οργανική / ΕΣΣΟ / Όλοι» of a unit that hosts a ΕΣΣΟ (PD.2b).
// Import from here only (the architecture test rejects deep imports from other layers).
export { EssoSplit, type EssoSplitProps } from './ui/EssoSplit';
export { useEssoSplit, type EssoSplitState } from './model/useEssoSplit';
