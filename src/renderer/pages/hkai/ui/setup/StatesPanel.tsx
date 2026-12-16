// The side panel of «Στήσιμο › Καταστάσεις»: the column that was pressed, its states, and where each of them counts.
// Purpose: `StatesPanel` shows the name (editable only for an own column `u1…`), the group and each app state of the column
//   with today's count; a state the user can change has a drop-down of columns (ONE `setSettings`, one undo), a fixed one says
//   «σταθερό» or why. «Σε καμία στήλη» (`NOWHERE`) lists the states that count nowhere; `new` makes an own column.
// Does NOT: count (props), keep the choice (the tab does) or write anything but through `useStatesEdit`.
// Owner layer: renderer/pages/hkai. Why: PC.6a (Michael 15/12, mockup C12, right column).
// Covering test: test/pc6a-setup-page.test.ts.
import { useState } from 'react';
import { feedChoices, feedsFor } from '../../../../../core/hkai/hkStateEdit';
import {
  FEED_FAMILY,
  type HkFeed,
  type HkStatesToday,
  hkFeeds,
  hkStateRows,
  noColStates,
} from '../../../../../core/hkai/hkStates';
import { useStore } from '../../../../shared/model';
import { Button, Select, type ValueEvent } from '../../../../shared/ui';
import { HK } from '../../../../../shared/unit';
import { grpWord } from '../../model/setupView';
import type { StatesEdit } from '../../model/useStatesEdit';
import { NewColForm, OwnNameForm } from './OwnColForms';

/** The key of the pseudo-row «Σε καμία στήλη». */
export const NOWHERE = '-';

/** Props of {@link StatesPanel}. */
export interface StatesPanelProps {
  /** A column key, `NOWHERE` or `new`. */
  sel: string;
  today: HkStatesToday | null;
  edit: StatesEdit;
  onClose: () => void;
}

/** One state: its name, family, today's count and the choice of its column. */
function FeedLine({ f, n, edit }: { f: HkFeed; n?: number; edit: StatesEdit }) {
  const { state } = useStore();
  const opts = feedChoices(f, state.settings);
  return (
    <li className="hkstates__feed">
      <span className="hkstates__feedname">
        <b>{f.name}</b>
        <small className="hkstates__fam"> {FEED_FAMILY[f.kind]}</small>
      </span>
      {n !== undefined && <span className="hkstates__feednum">{n}</span>}
      {f.edit && opts.length ? (
        <Select
          className="ui-select"
          aria-label={'Στήλη για «' + f.name + '»'}
          value={f.col}
          onChange={(e: ValueEvent) => edit.setCol(f, e.target.value)}
        >
          {opts.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </Select>
      ) : (
        <span className="hkstates__fixed">{f.note || 'σταθερό'}</span>
      )}
    </li>
  );
}

/** A choice «+ Βάλε κατάσταση σε αυτή τη στήλη…». */
function AddFeed({ colKey, edit }: { colKey: string; edit: StatesEdit }) {
  const { state } = useStore();
  const [v, setV] = useState('');
  const list = feedsFor(hkFeeds(state.settings), colKey, state.settings);
  if (!list.length) return null;
  return (
    <Select
      className="ui-select"
      aria-label="Βάλε κατάσταση σε αυτή τη στήλη"
      value={v}
      onChange={(e: ValueEvent) => {
        const f = list.find((x) => x.id === e.target.value);
        if (f) edit.setCol(f, colKey);
        setV('');
      }}
    >
      <option value="">+ Βάλε κατάσταση σε αυτή τη στήλη…</option>
      {list.map((f) => (
        <option key={f.id} value={f.id}>
          {f.name}
        </option>
      ))}
    </Select>
  );
}

/** The panel. */
export function StatesPanel({ sel, today, edit, onClose }: StatesPanelProps) {
  const { state } = useStore();
  const row = hkStateRows(state.settings).find((r) => r.key === sel);
  const close = (
    <Button size="sm" variant="ghost" onClick={onClose}>
      Κλείσε
    </Button>
  );
  if (sel === 'new')
    return (
      <aside className="hkstates__panel">
        <NewColForm edit={edit} onDone={onClose} />
        {close}
      </aside>
    );
  if (sel === NOWHERE)
    return (
      <aside className="hkstates__panel">
        <h3 className="hkstates__title">Σε καμία στήλη της {HK()}</h3>
        <p className="note">Εδώ μένουν οι καταστάσεις που δεν μετρούν σε στήλη. Διάλεξε στήλη για κάθε μία.</p>
        <ul className="hkstates__feeds">
          {noColStates(state.settings).map((f) => (
            <FeedLine key={f.id} f={f} edit={edit} n={today?.away.find((a) => a.feed.id === f.id)?.people.length} />
          ))}
        </ul>
        {close}
      </aside>
    );
  if (!row) return null;
  const other = today?.other[row.key] || 0;
  return (
    <aside className="hkstates__panel">
      <h3 className="hkstates__title">{row.name}</h3>
      {row.own ? (
        <OwnNameForm key={row.key} colKey={row.key} name={row.name} short={row.short} edit={edit} />
      ) : (
        <p className="note">Η στήλη είναι του εντύπου: το όνομά της δεν αλλάζει.</p>
      )}
      <p className="note">Ομάδα: {grpWord(row.grp)}</p>
      <ul className="hkstates__feeds">
        {row.feeds.map((f) => (
          <FeedLine key={f.id} f={f} edit={edit} n={today ? today.byFeed[f.id] || 0 : undefined} />
        ))}
      </ul>
      {other > 0 && <p className="note">Άλλοι: {other} (δηλώσεις και υπηρεσίες χωρίς άλλη κατάσταση)</p>}
      <AddFeed colKey={row.key} edit={edit} />
      {close}
    </aside>
  );
}
