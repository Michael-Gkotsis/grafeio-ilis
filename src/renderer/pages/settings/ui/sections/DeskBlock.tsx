// The block «Γραφεία αυτής της Μονάδας (N)» of the card «Επίπεδο γραφείου»: the table of the desks, and the invitation.
//
// Purpose: `DeskBlock`. One desk (every office today): the line «Ένας υπολογιστής κάνει όλη τη δουλειά.» and «Πρόσκληση γραφείου…».
//   More desks: the table «Γραφείο / Αλλάζει / Ήρθε τελευταίο» with «Άλλαξε» on each row. A PC that is not the main desk sees the
//   table only to read, with «Τα γραφεία τα αλλάζει το …».
// Does NOT: call the api itself (the dialogs do) or draw the level tiles (OfficeLevelCard).
// Owner layer: renderer/pages/settings. Why: L3.1b, mockup 2; the card file stays under its size limit.
// Covering test: test/levels-desks-screens.test.ts.
import { useState } from 'react';
import { isMainDesk, type OrgFile } from '../../../../../core/org';
import { Button } from '../../../../shared/ui';
import { DESK_FOLDED, DESK_HELP, deskRows, deskTitle, desksReadOnly, showsTable } from '../../model/deskView';
import { DeskEditDialog } from './DeskEditDialog';
import { DeskInviteDialog } from './DeskInviteDialog';

/** The block; `setOrg` keeps every new org file. */
export function DeskBlock({ org, setOrg }: { org: OrgFile; setOrg: (org: OrgFile) => void }) {
  const main = isMainDesk(org);
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const rows = deskRows(org);
  const edit = rows.find((r) => r.id === editing);
  return (
    <div className="ol__box ol__box--desks" id="st-desks">
      {showsTable(org) ? (
        <div className="dk">
          <b>{deskTitle(org)}</b>
          <div className="dk__row dk__row--head" aria-hidden="true">
            <span>Γραφείο</span>
            <span>Αλλάζει</span>
            <span>Ήρθε τελευταίο</span>
            <span />
          </div>
          {rows.map((r) => (
            <div key={r.id} className="dk__row">
              <span className="dk__name">
                {r.name}
                {(r.main || r.self) && (
                  <small>{[r.main && 'κύριο', r.self && 'αυτός ο υπολογιστής'].filter(Boolean).join(' · ')}</small>
                )}
              </span>
              <span>{r.areas}</span>
              <span>{r.last}</span>
              <span>
                {main && (
                  <Button size="sm" variant="outline" onClick={() => setEditing(r.id)}>
                    Άλλαξε
                  </Button>
                )}
              </span>
            </div>
          ))}
          <span className="field__help">{DESK_HELP}</span>
          {!main && <span className="field__help">{desksReadOnly(org)}</span>}
        </div>
      ) : (
        <span className="dk__folded">{DESK_FOLDED}</span>
      )}
      <div className="dk__acts">
        {main && (
          <Button size="sm" variant="outline" onClick={() => setInviting(true)}>
            Πρόσκληση γραφείου…
          </Button>
        )}
      </div>
      {inviting && <DeskInviteDialog org={org} onDone={setOrg} onClose={() => setInviting(false)} />}
      {edit && (
        <DeskEditDialog org={org} id={edit.id} name={edit.name} onDone={setOrg} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
