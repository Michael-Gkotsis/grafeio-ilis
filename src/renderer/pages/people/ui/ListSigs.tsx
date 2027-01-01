// The signatures of the «Δυναμολόγιο» list: the button of the head, and the row of «Περισσότερα» in a short window.
// Purpose: `sigs` and `sigsRow`, plain functions that `PeopleList` calls while it renders.
// Does NOT: make the file (the list model does) or hold state.
// Owner layer: renderer/pages/people. Why: PeopleList.tsx stays under 400 lines.
// Covering test: test/imp8-short-window.test.ts, test/screens-main.test.ts.
import type { Sig } from '../../../../shared/sigs';
import type { MoreRow } from '../../../shared/ui';
import { SigsMenu, sigsTip } from '../../../widgets/export';
import type { usePeople } from '../model/usePeople';

type PeopleModel = ReturnType<typeof usePeople>;

// The signatures of the list: the button of the head, or the dialog alone when a row of «Περισσότερα» opens it.
export function sigs(m: PeopleModel) {
  const { xl, today, exportXl, printRoster, hp, short } = m;
  return (
    <SigsMenu
      form="roster"
      date={today}
      label="το Δυναμολόγιο"
      disabled={xl}
      headId={hp.headId}
      go={(pr: boolean, s?: Sig[], hid?: string) => (pr ? printRoster(s, hid) : exportXl(s, hid))}
      open={short ? m.sigsOpen : undefined}
      onClose={() => m.setSigsOpen(false)}
    />
  );
}

export const sigsRow = (m: PeopleModel): MoreRow => ({
  key: 'sigs',
  label: 'Υπογραφές στο χαρτί…',
  disabled: m.xl,
  tip: sigsTip(m.state.settings, 'roster'),
  onClick: () => m.setSigsOpen(true),
});
