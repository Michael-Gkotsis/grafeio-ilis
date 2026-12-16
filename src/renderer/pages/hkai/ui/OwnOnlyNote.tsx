// The banner of a πυροβολαρχία that has no Excel of its own for the ΗΚΑΠ yet.
//
// Purpose: `OwnOnlyNote` tells that the ΗΚΑΠ comes out only with the unit's Excel and opens step 1 of «Οδηγός ΗΚΑΠ».
// Does NOT: write a file, hide the counts (the engine counts the same, so the strip and the summary stay) or offer
//   the form of the app (ΗΚΑΠ has none; PB.2b, Michael Q3 15/12).
// Owner layer: renderer/pages/hkai. Why: the export and the preview stop for this unit (main `OwnOnlyError`), so the
//   screen says why before the first press.
// Covering test: test/pb2b-pyr-ui.test.ts.
import { hasAppForm } from '../../../../core/model/unit';
import { hkOwnFormOf } from '../../../../core/hkai/hkOwnForm';
import type { Settings } from '../../../../core/model/settings';
import { useNav } from '../../../shared/model';
import { Button, NextStep } from '../../../shared/ui';

/** True when the unit has no form of the app for its report and chose no file of its own. */
export const ownOnlyNow = (st: OwnOnlySettings): boolean =>
  !hasAppForm(st) && !st.forms?.hkai?.file && !hkOwnFormOf({ hkaiOwn: st.hkaiOwn, reports: st.reports });
/** What `ownOnlyNow` reads; a paper that comes out instead of the ΗΚΑΠ (PC.6d3) takes the banner away. */
export type OwnOnlySettings = Pick<Settings, 'unitKind' | 'forms'> & Partial<Pick<Settings, 'hkaiOwn' | 'reports'>>;

/** The banner, or nothing for the other unit kinds and for a unit that chose its file. */
export function OwnOnlyNote({ settings }: { settings: OwnOnlySettings }) {
  const nav = useNav();
  if (!ownOnlyNow(settings)) return null;
  return (
    <NextStep
      tone="warn"
      title="Η ΗΚΑΠ βγαίνει μόνο με το Excel της μονάδας"
      actions={<Button onClick={() => nav.set({ hkwiz: '1' })}>Οδηγός ΗΚΑΠ…</Button>}
    >
      Η εφαρμογή δεν έχει δικό της έντυπο ΗΚΑΠ. Διάλεξε το Excel της μονάδας σου και λες μία φορά τι μπαίνει σε κάθε
      κελί.
    </NextStep>
  );
}
