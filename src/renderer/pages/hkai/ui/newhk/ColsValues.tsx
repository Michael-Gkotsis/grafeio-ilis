// The group «Τιμές της εφαρμογής» of step 2 of the wizard «Νέα ΗΚΑΙ»: Εξοδούχοι, Παραμένοντες, «Άλλη τιμή…».
//
// Purpose: `ColsValues` = two ticks and the button «Άλλη τιμή…» that opens the pick of the «Στήλες» tab of the page «Στήσιμο»
//   (`ValuePick`: a post, a role, a room, a duty of the day, an own field) with «Πρόσθεσε».
// Does NOT: count the value (core/hkai/hkValueCounts.ts) or keep a value of the draft that is not a column.
// Owner layer: renderer/pages/hkai. Why: PC.6d2; the pick is reused, not written again.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { useState } from 'react';
import { hkValueName } from '../../../../../core/hkai/hkValueCounts';
import type { HkValSrc } from '../../../../../core/model/lists';
import { OWN_KEY } from '../../../../../core/reports/ownCols';
import { condField } from '../../../../../core/reports/ownConds';
import { blocksOf } from '../../../../../core/model/settingsAccess';
import { useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { valReady } from '../../model/colsDraft';
import { hasVal, toggleVal } from '../../model/newHk';
import type { NewHk } from '../../model/useNewHk';
import { ValuePick } from '../setup/ColsValue';
import { Tick } from './Tick';

const START: HkValSrc = { k: 'post', v: '' };

/** The group. */
export function ColsValues({ m }: { m: NewHk }) {
  const { state } = useStore();
  const st = state.settings;
  const name = (v: HkValSrc) => hkValueName(v, st, (id) => blocksOf(st).find((b) => b.id === id)?.name || id, state);
  // the heading of a value on the paper: its words; of an own field, the name of the field
  const head = (v: HkValSrc) => (v.k === 'own' ? (condField(state, OWN_KEY + v.f)?.name ?? '') : name(v));
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState<HkValSrc>(START);
  const def = m.draft.def;
  const fixed: HkValSrc[] = [{ k: 'outs' }, { k: 'stay' }];
  return (
    <div className="hknew__group">
      <b>Τιμές της εφαρμογής</b>
      {fixed.map((v) => (
        <Tick
          key={v.k}
          on={hasVal(def, v)}
          label={name(v).replace(' της μέρας', '')}
          onChange={() => m.edit((d) => toggleVal(d, v, name(v)))}
        />
      ))}
      {!open && (
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          Άλλη τιμή…
        </Button>
      )}
      {open && (
        <div className="hknew__other">
          <ValuePick val={val} onChange={setVal} />
          <Button
            size="sm"
            disabled={!valReady(val, state) || hasVal(def, val)}
            why={hasVal(def, val) ? 'Η τιμή είναι ήδη στήλη' : 'Λείπει: η τιμή'}
            onClick={() => {
              m.edit((d) => toggleVal(d, val, head(val)));
              setOpen(false);
              setVal(START);
            }}
          >
            Πρόσθεσε
          </Button>
        </div>
      )}
    </div>
  );
}
