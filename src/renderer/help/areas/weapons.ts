// «Βοήθεια» › Οπλισμός και οχήματα: the jobs of this area, step by step, in the words of the screens.
// Purpose: `weaponsArea` (its groups in order and the reference topics under «Τι σημαίνει») and the texts of its jobs.
// Does NOT: decide what shows with a closed function (help/view.ts) or draw anything (pages/guide).
// Owner layer: renderer, next to guideText.ts. The markup is the one of guideText.ts: `1. ` step, `! ` warning.
// Covering test: test/help-tasks.test.ts (every button name in «…» exists in the app).
import type { HelpArea, HelpTask } from '../types';

export const weaponsArea: HelpArea = {
  id: 'weapons',
  title: 'Οπλισμός και οχήματα',
  groups: [],
  refs: ['weapons', 'vehicles', 'set-assets'],
};

export const weaponsTasks: HelpTask[] = [];
