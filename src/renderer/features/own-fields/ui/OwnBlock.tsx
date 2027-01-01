// «Δικά μου πεδία» on the soldier and cadre cards: the rows at the end of the tab «Στοιχεία».
//
// Purpose: `OwnBlock`: «Όνομα: τιμή» for each field of this kind of person and «Άλλαξε…» (opens `OwnValsDialog`).
// Does NOT: draw anything when the office has no field for this kind of person (so the card and its snapshot stay the same),
//   or show «Άλλαξε…» in a read-only office or when every field is of another desk.
// Owner layer: renderer/features/own-fields. Why: both cards show the same block; it goes inside their `<dl class="kv">`.
// Covering test: test/levels-own-fields-ui.test.ts.
import { Fragment, useState } from 'react';
import { desksOf, hasDesks, selfDesk } from '../../../../core/org/desks';
import { typeOf } from '../../../../core/people/ownFields';
import { Writable, useOrg, useReadOnly, useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { deskWord, valueRows } from '../model/view';
import { OwnValsDialog } from './OwnValsDialog';

/** Props of `OwnBlock`: 'p' soldier / 'c' cadre, `personKey` = 'p:12' / 'c:abc', `title` = his name. */
export interface OwnBlockProps {
  who: 'p' | 'c';
  personKey: string;
  title: string;
}

/** The desk of this PC and the names of the desks (null with no desks: nothing says «το αλλάζει το …»). */
export function useDeskNames(): { desk: string; names: Record<string, string> | null } {
  const { org } = useOrg();
  if (!org || !hasDesks(org)) return { desk: org ? selfDesk(org) : 'main', names: null };
  return { desk: selfDesk(org), names: Object.fromEntries(desksOf(org).map((d) => [d.id, d.name])) };
}

export function OwnBlock({ who, personKey, title }: OwnBlockProps) {
  const { state } = useStore();
  const own = useDeskNames();
  // a read-only office view shows ANOTHER office's fields: the desk names of this PC do not apply to them
  const ro = useReadOnly();
  const { desk } = own;
  const names = ro ? null : own.names;
  const [open, setOpen] = useState(false);
  const rows = valueRows(state, who, personKey, desk);
  if (!rows.length) return null;
  return (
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
      {open && (
        <OwnValsDialog title={title} personKey={personKey} rows={rows} desks={names} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
