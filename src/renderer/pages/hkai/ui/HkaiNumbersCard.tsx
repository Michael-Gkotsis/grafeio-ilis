// The «Από πού βγαίνει κάθε αριθμός» card of the «ΗΚΑΙ» page: one row per source with its count and its names.
// Purpose: `HkaiNumbersCard`; a row shows the source and the count, «ονόματα ›» opens its name buttons (cadre first:
//   they open the cadre sheet; then soldiers: they open the person). «Πώς μετράει;» at the foot is a `<details>` with
//   the long explanation; the note about absences the form does not count stays visible, it is a warning.
// Does NOT: hold the numbers or the names (the screen passes `useHkai()` in) or the rules (model/view.ts).
// Owner layer: renderer/pages/hkai. Why: U13 turned the long list of names into one-line rows that open on demand,
//   so the page fits one screen at 1366; the open rows are local state, never saved.
// Covering test: test/screens-main.test.ts, test/hkai-view.test.ts.
import { useState } from 'react';
import { OfficeTag } from '../../../entities/person';
import { useScope } from '../../../shared/model';
import { Button, Card } from '../../../shared/ui';
import { shortName } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { HK } from '../../../../shared/unit';
import type { useHkai } from '../model/useHkai';

/** Props: `s` is the result of `useHkai()`. */
export interface HkaiNumbersCardProps {
  s: ReturnType<typeof useHkai>;
}

/** The name buttons of one source: cadre first (they open the cadre sheet), then soldiers (they open the person). */
function HkaiNames({ s, k }: { s: ReturnType<typeof useHkai>; k: string }) {
  const { nav, h, cadreOf, cadreSeen } = s;
  const total = !!useScope().all;
  // a total can have hundreds of names in one source
  const [limit, setLimit] = useState(50);
  const cadre = cadreOf(k);
  const soldiers = h.cols[k];
  const room = total ? limit : Infinity;
  const more = cadre.length + soldiers.length - room;
  return (
    <div className="hkai__names" id={'hkai-names-' + k}>
      {cadre.slice(0, room).map((c) => (
        <button
          key={c.id}
          type="button"
          data-tip="Στέλεχος· ανοίγει η κάρτα του, όπου αλλάζει η κατάσταση"
          onClick={() => nav.openCadre(c.id, cadreSeen)}
        >
          {rankTxt(c)} {c.last}
          <OfficeTag sub={c.sub} />
        </button>
      ))}
      {soldiers.slice(0, Math.max(0, room - cadre.length)).map((p) => (
        <button key={p.id} type="button" onClick={() => nav.openPerson(p.id)}>
          {shortName(p)}
          <OfficeTag sub={p.sub} />
        </button>
      ))}
      {more > 0 && (
        <Button variant="ghost" size="sm" onClick={() => setLimit(limit + 200)}>
          Δείξε κι άλλους ({more})
        </Button>
      )}
    </div>
  );
}

/** The card; keeps which rows are open (column keys). */
export function HkaiNumbersCard({ s }: HkaiNumbersCardProps) {
  const { h, src } = s;
  const [open, setOpen] = useState<string[]>([]);
  const toggle = (k: string) => setOpen((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
  return (
    <Card title="Από πού βγαίνει κάθε αριθμός" flush>
      <ul className="hkai__src">
        {src.map(([k, , full]) => {
          const count = h.cols[k].length + (h.cadre[k]?.length || 0);
          const shown = open.includes(k) && count > 0;
          return (
            <li key={k} className="hkai__srcrow">
              <span className="hkai__srclabel">{full}</span>
              <span className="hkai__srcn num">{count || '—'}</span>
              {count > 0 && (
                <button
                  type="button"
                  className="hkai__link"
                  aria-expanded={shown}
                  aria-controls={'hkai-names-' + k}
                  onClick={() => toggle(k)}
                >
                  {shown ? 'Κρύψε ονόματα' : 'Δες ονόματα'}
                </button>
              )}
              {shown && <HkaiNames s={s} k={k} />}
            </li>
          );
        })}
      </ul>
      <div className="hkai__foot">
        {h.noCol.length > 0 && (
          <p className="hkai__warn">
            {h.noCol.length}{' '}
            {h.noCol.length === 1 ? 'απών της εφαρμογής δεν μετρά' : 'απόντες της εφαρμογής δεν μετρούν'}
            {' στην '}
            {HK()} ({[...new Set(h.noCol.map((x) => x.kind))].join(', ')}).
          </p>
        )}
        <details className="hkai__how">
          <summary>Πώς μετράει;</summary>
          <p>
            Υπηρεσία από την κατάσταση υπηρεσιών, ΕΥ και ποινές από τα ιατρικά και τις ποινές, απόντες από άδειες,
            αναρρωτικές και νοσοκομείο· τα στελέχη από τις καταστάσεις τους στην καρτέλα Στελέχη. Κάθε άτομο μετριέται
            μία φορά. Διαθέσιμοι = Δύναμη − Απόντες (ο τύπος του εντύπου). Οι εξοδούχοι δεν μετρούν.
          </p>
        </details>
      </div>
    </Card>
  );
}
