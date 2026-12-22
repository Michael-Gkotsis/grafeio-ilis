// Public API of features/new-ranks: the window «Νέοι βαθμοί 2027» and its row in the «⋯» menu of Στελέχη.
// The window is loaded when it opens, so the first file of the app does not grow.
import { createElement, lazy, Suspense } from 'react';
import type { MoreSection } from '../../shared/ui';

const NewRanksDialog = lazy(async () => ({ default: (await import('./ui/NewRanksDialog')).NewRanksDialog }));

/** The window, loaded on demand. */
export function NewRanks({ onClose }: { onClose: () => void }) {
  return createElement(Suspense, { fallback: null }, createElement(NewRanksDialog, { onClose }));
}

/** The row of the «⋯» menu of Στελέχη. */
export const newRanksSection = (open: () => void): MoreSection => ({
  key: 'ranks',
  rows: [{ key: 'ranks', label: 'Νέοι βαθμοί 2027…', onClick: open }],
});
export { RankNextRow } from './ui/RankNextRow';
