// The «Απόλυση ΕΣΣΟ» dialog (unit mode): a whole ΕΣΣΟ leaves the strength on one day, with exceptions.
// Purpose: `DischargeDialog`: the people in strength of one ΕΣΣΟ, all ticked; untick the ones that stay.
// Does NOT: apply the discharge (the `dischargeEsso` command does, and `applyMoves` on a later day).
// Owner layer: renderer/features/unit-moves. Why: a series leaves the unit together every three months.
// Covering test: test/unit-moves.test.ts.
import { useMemo, useState } from 'react';
import { heldOf, holderText, itemsTxt } from '../../../../core/assets/assets';
import { addDays, dm, type ISODate } from '../../../../shared/dates';
import { fullName, type Person } from '../../../../shared/domain';
import { parseEsso } from '../../../../shared/esso';
import { essoDischarge, essoKeyOf, essoMonthsOf, monthEnd } from '../../../../shared/mode';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { Alert, Button, DateField, Dialog, Why, useToast, type ValueEvent } from '../../../shared/ui';

/** Props of `DischargeDialog`. */
export interface DischargeDialogProps {
  /** The ΕΣΣΟ as the roster writes it («2025 Γ΄»). */
  esso: string;
  onClose: () => void;
}

/** The warning for the leaving soldiers who still have items charged in the register (nothing is handed in by itself). */
function HeldAlert({ pids }: { pids: number[] }) {
  const { state } = useStore();
  const held = useMemo(
    () => heldOf(state, pids),
    [state.people, state.assets, state.cadreList, state.settings, pids.join(',')],
  );
  if (!held.length) return null;
  return (
    <Alert tone="warn">
      <div>
        Έχουν χρεωμένα στο Μητρώο {held.length} {held.length === 1 ? 'άτομο' : 'άτομα'}: θα μείνουν χρεωμένα σε άτομα εκτός
        δύναμης (δεν ξεχρεώνονται μόνα τους).
        <ul style={{ margin: '4px 0 0', paddingLeft: '18px', maxHeight: '110px', overflow: 'auto' }}>
          {held.map((x) => (
            <li key={x.pid}>
              {holderText(state, { k: 'person', pid: x.pid })}: {itemsTxt(x.rows, 4)}
            </li>
          ))}
        </ul>
      </div>
    </Alert>
  );
}

/** Discharges one ΕΣΣΟ; the default day is the end of its discharge month (today if that is past). */
export function DischargeDialog({ esso, onClose }: DischargeDialogProps) {
  const { state, run, today } = useStore();
  const toast = useToast();
  const people: Person[] = useMemo(
    () =>
      state.people
        .filter((p) => p.active && essoKeyOf(p) === esso)
        .sort((a, b) => a.last.localeCompare(b.last, 'el') || a.first.localeCompare(b.first, 'el')),
    [state.people, esso],
  );
  const e = parseEsso(esso);
  const def = e ? monthEnd(essoDischarge(e, 12, essoMonthsOf(state.settings))) : today;
  const [on, setOn] = useState<ISODate>(def < today ? today : def);
  const [keep, setKeep] = useState<Set<number>>(new Set());
  const pids = people.filter((p) => !keep.has(p.id)).map((p) => p.id);
  const miss = !pids.length ? 'Διάλεξε τουλάχιστον έναν' : '';
  const toggle = (id: number) =>
    setKeep((k) => {
      const n = new Set(k);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const go = async () => {
    if (!(await run({ t: 'dischargeEsso', esso, on, pids }, false))) return;
    toast({
      text: 'ΕΣΣΟ ' + esso + ': ' + (on <= today ? 'απολύθηκαν ' : 'απολύονται στις ' + dm(on) + ': ') + pids.length,
    });
    onClose();
  };
  const footer = (
    <>
      <Why text={miss} />
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button variant="destructive" disabled={!!miss} why={miss} onClick={go}>
        Απόλυση {pids.length}
      </Button>
    </>
  );
  return (
    <Dialog
      title={'Απόλυση ΕΣΣΟ ' + esso}
      description={people.length + ' σε δύναμη. Ξετσέκαρε όσους μένουν.'}
      onClose={onClose}
      footer={footer}
    >
      <div className="field" style={{ maxWidth: '220px' }}>
        <label className="field__label" htmlFor="ds-on">
          Ημερομηνία απόλυσης
        </label>
        <DateField
          id="ds-on"
          className="ui-input"
          max={addDays(today, 366)}
          value={on}
          onChange={(ev: ValueEvent) => ev.target.value && setOn(ev.target.value)}
        />
      </div>
      <ul className="hist" style={{ maxHeight: '320px', overflow: 'auto' }}>
        {people.map((p) => (
          <li key={p.id}>
            <label className="kv__check">
              <input type="checkbox" className="ui-check" checked={!keep.has(p.id)} onChange={() => toggle(p.id)} />
              <span>{fullName(p)}</span>
            </label>
          </li>
        ))}
      </ul>
      <HeldAlert pids={pids} />
      <div className="note">
        {on <= today
          ? 'Βγαίνουν εκτός δύναμης τώρα'
          : 'Μένουν σε δύναμη ως τις ' + dm(addDays(on, -1)) + ' και βγαίνουν μόνοι τους στις ' + dm(on)}
        , με λόγο ΑΠΟΛΥΣΗ, και γράφονται στις 2. ΔΙΑΓΡΑΦΕΣ της {HK()}. Αναιρείται με μία αναίρεση.
      </div>
    </Dialog>
  );
}
