// The place of the setup of the ΗΚΑΙ in Ρυθμίσεις (PC.6a): one line that opens the page «ΗΚΑΙ › Στήσιμο».
// Purpose: `HkMoved` tells where the rows, the own columns, the column of each status, the header and the sections of the
//   ΗΚΑΙ are now and links to each tab of the page.
// Does NOT: hold any setting (the cards live in pages/hkai, inside the tabs of the page «Στήσιμο»).
// Owner layer: renderer/pages/settings. Why: Michael 15/12 (mockup C12, Q19): the setup sits in the ΗΚΑΙ; the old section, its
//   side-list entry and its search entries stay, so nobody gets lost (like `DutyMoved`).
// Covering test: test/pc6a-setup-page.test.ts.
import { HK } from '../../../../../shared/unit';
import { GoLink } from '../../../../shared/ui';
import { fnShown } from '../../../../shared/lib/functions';
import { useStore } from '../../../../shared/model';

/** The one line. */
export function HkMoved() {
  const { state } = useStore();
  if (!fnShown(state.settings, 'hkai')) return null;
  return (
    <div className="stack" data-hk-moved="">
      <p className="note">
        Οι γραμμές, οι δικές σου στήλες, η στήλη κάθε κατάστασης, η κεφαλίδα και οι ενότητες της {HK()} είναι τώρα στη
        σελίδα {HK()} › Στήσιμο.{' '}
        <GoLink view="hkai" params={{ hkset: 'st' }}>
          Καταστάσεις ›
        </GoLink>{' '}
        <GoLink view="hkai" params={{ hkset: 'cols' }}>
          Στήλες ›
        </GoLink>{' '}
        <GoLink view="hkai" params={{ hkset: 'rows' }}>
          Γραμμές ›
        </GoLink>
      </p>
    </div>
  );
}
