// «Βοήθεια» › Ρυθμίσεις: the jobs of this area, step by step, in the words of the screens.
// Purpose: `templatesArea` (its groups in order and the reference topics under «Τι σημαίνει») and the texts of its jobs.
// Does NOT: decide what shows with a closed function (help/view.ts) or draw anything (pages/guide).
// Owner layer: renderer, next to guideText.ts. The markup is the one of guideText.ts: `1. ` step, `! ` warning.
// Covering test: test/help-tasks.test.ts (every button name in «…» exists in the app).
import type { HelpArea, HelpTask } from '../types';

export const templatesArea: HelpArea = {
  id: 'templates',
  title: 'Ρυθμίσεις',
  groups: [],
  refs: [
    'set-unit',
    'set-rooms',
    'set-lists',
    'set-look',
    'set-size',
    'set-clock',
    'set-backup',
    'set-update',
    'history',
    'first-open',
    'fek',
  ],
};

export const templatesTasks: HelpTask[] = [];
