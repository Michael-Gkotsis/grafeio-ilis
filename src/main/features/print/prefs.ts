// The remembered print settings of each form.
//
// Purpose: `savePrintPrefs` (remember or forget the settings of a form in `meta.json`, keeping the last 200 forms). The
//   saved settings are read by `printSetup` (formPreview.ts), for the print window and for the screen preview.
// Does NOT: open the print window (preview.ts) or answer the window's IPC (ipc.ts).
// Owner layer: main (architecture), `features/print`. Imports app/meta and the print engine (`main/print.ts`).
// Why: moved verbatim from main.ts (Phase 4.5). `printPrefs` in `meta.json` is a frozen data contract (CLAUDE.md
//   rule 3): the same keys and the same order of keys (the oldest are dropped first).
// Covering test: test/print-sheets.test.ts, test/print*.test.ts; `npm run bench:golden` (print geometry).
import { readMeta, writeMeta } from '../../app/meta';
import type { PrintOpts } from '../../print';

/**
 * Remembers the settings of a form, or forgets them.
 * @param o the settings to remember; `null` forgets the saved ones
 */
export function savePrintPrefs(key: string, o: PrintOpts | null) {
  const all = { ...(readMeta().printPrefs || {}) };
  if (o) {
    const { breaks: _b, ...keep } = o;
    delete all[key];
    all[key] = keep;
  } else delete all[key];
  const keys = Object.keys(all);
  for (const k of keys.slice(0, Math.max(0, keys.length - 200))) delete all[k]; // the last 200 forms
  writeMeta({ printPrefs: all });
}
