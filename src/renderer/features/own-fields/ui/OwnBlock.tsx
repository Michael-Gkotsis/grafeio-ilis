// «Δικά μου πεδία» on the soldier and cadre cards: the rows at the end of a tab of the card.
//
// Purpose: `OwnBlock`: «Όνομα: τιμή» for each field of this kind of person in this tab and «Άλλαξε…» (opens `OwnValsDialog`
//   with the fields of the tab).
// Does NOT: draw anything when the office has no field for this kind of person in this tab (so the card and its snapshot stay the same),
//   or show «Άλλαξε…» in a read-only office or when every field is of another desk.
// Owner layer: renderer/features/own-fields. Why: both cards show the same block. In «Στοιχεία» it goes inside their `<dl class="kv">`; in another tab it makes its own.
// Covering test: test/levels-own-fields-ui.test.ts.
import { Fragment, useState } from 'react';
import { desksOf, hasDesks, selfDesk } from '../../../../core/org/desks';
import { typeOf } from '../../../../core/people/ownFields';
import { Writable, useOrg, useReadOnly, useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { deskWord, valueRows, type CardTab } from '../model/view';
import { OwnValsDialog } from './OwnValsDialog';

/** Props of `OwnBlock`: 'p' soldier / 'c' cadre, `personKey` = 'p:12' / 'c:abc', `title` = his name, `tab` = the tab of the card. */
export interface OwnBlockProps {
  who: 'p' | 'c';
  personKey: string;
  title: string;
  tab?: CardTab;
}

/** The desk of this PC and the names of the desks (null with no desks: nothing says «το αλλάζει το …»). */
export function useDeskNames(): { desk: string; names: Record<string, string> | null } {
  const { org } = useOrg();
  if (!org || !hasDesks(org)) return { desk: org ? selfDesk(org) : 'main', names: null };
  return { desk: selfDesk(org), names: Object.fromEntries(desksOf(org).map((d) => [d.id, d.name])) };
}

export function OwnBlock({ who, personKey, title, tab = 'info' }: OwnBlockProps) {
  const { state } = useStore();
  const own = useDeskNames();
  // a read-only office view shows ANOTHER office's fields: the desk names of this PC do not apply to them
  const ro = useReadOnly();
  const { desk } = own;
  const names = ro ? null : own.names;
  const [open, setOpen] = useState(false);
  const rows = valueRows(state, who, personKey, desk, tab);
  if (!rows.length) return null;
  const list = (
    <>
      <dt className="kv__full ownf__title">Δικά μου πεδία</dt>
      {rows.map((r) => (
        <Fragment key={r.f.id}>
          <dt className={typeOf(r.f) === 'long' ? 'ownf__full' : undefined}>{r.f.name}</dt>
          <dd className={typeOf(r.f) === 'long' ? 'ownf__full ownf__long' : undefined}>
            {r.text || '—'}{' '}
            {deskWord(r.f, desk, names) && <small className="muted">{deskWord(r.f, desk, names)}</small>}
          </dd>
        </Fragment>
      ))}
      {rows.some((r) => r.mine) && (
        <Writable>
          <dt className="kv__full">&nbsp;</dt>
          <dd className="kv__full">
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
              Άλλαξε…
            </Button>
          </dd>
        </Writable>
      )}
    </>
  );
  return (
    <>
      {tab === 'info' ? list : <dl className="kv">{list}</dl>}
      {open && (
        <OwnValsDialog title={title} personKey={personKey} rows={rows} desks={names} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
