// The names a form writes under its signatures now (pure; shared by the page and by main).
// Purpose: `currentNames`.
// Does NOT: find old names (oldSigners.ts) or read a file.
// Owner layer: core/reports (pure).
// Why: the page and the export must call the same name «the signer now» (PR 2.25, P-187).
// Covering test: test/pr225-old-signers.test.ts.
import { sigsSaved } from '../forms/sigs';
import type { Settings } from '../model/settings';
import type { Report } from '../model/reportTypes';

/** The signers of the settings and the names of the signatures of the form (its own, else the common ones). */
export const currentNames = (
  st: Pick<Settings, 'signers' | 'sigs'>,
  r: Pick<Report, 'sigs'>,
  signers?: { sergeant: string; commander: string },
): string[] =>
  [
    signers?.sergeant ?? st.signers?.sergeant,
    signers?.commander ?? st.signers?.commander,
    ...(r.sigs ?? sigsSaved(st, 'reports')).map((x) => x.name),
  ].filter((x): x is string => !!x && !!x.trim());
