// The rows «Βοήθεια: …» of the Ctrl+K search box.
// Purpose: `helpRows(question, state settings, open)` = at most 6 jobs that answer the question.
// Does NOT: draw the rows (app/CommandPalette.tsx); app/usePaletteItems.ts loads this file only when the box opens, so
//   the job texts stay out of the first chunk.
// Owner layer: renderer, next to guideText.ts.
// Covering test: test/help-screen.test.ts.
import type { Settings } from '../../core/model/settings';
import { isShown } from '../shared/lib/shown';
import { HELP_TASKS } from './index';
import { searchTasks } from './search';
import { hkText, jobOpen } from './view';

/** Most job rows in the search box. */
const MAX_ROWS = 6;

/**
 * @param question - the text of the search box
 * @param settings - for the closed functions
 * @returns one `{ id, title }` for each job row, best first
 */
export function helpRows(question: string, settings: Pick<Settings, 'hide'>): { id: string; title: string }[] {
  if (!isShown(settings, 'guide')) return [];
  const jobs = [...HELP_TASKS.values()].filter((t) => jobOpen(t, settings));
  return searchTasks(question, jobs)
    .slice(0, MAX_ROWS)
    .map((t) => ({ id: t.id, title: 'Βοήθεια: ' + hkText(t.title) }));
}
