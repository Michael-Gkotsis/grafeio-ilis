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
import { MODES, conscriptsOf, dischargeRun, groupsText, useDischargeDays, type DayMode } from '../model/useDischargeDays';
import { fnShown } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model';
import { Alert, Button, DateField, Dialog, Segmented, Why, useToast, type ValueEvent } from '../../../shared/ui';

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
        Έχουν χρεωμένα στο Μητρώο {held.length} {held.length === 1 ? 'άτομο' : 'άτομα'}: θα μείνουν χρεωμένα σε άτομα
        εκτός δύναμης (δεν ξεχρεώνονται μόνα τους).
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

/** The choice of the day: the two ways (only when every man has a day) and either the groups or the one date box. */
function DayPick(p: {
  choose: boolean;
  mode: DayMode;
  onMode: (m: DayMode) => void;
  /** The groups «18/10: 42 · 25/10: 3»; '' = the one date box shows. */
  groups: string;
  on: ISODate;
  max: ISODate;
  onOn: (d: ISODate) => void;
}) {
  return (
    <>
      {p.choose && (
        <div className="field">
          <span className="field__label">Μέρα απόλυσης</span>
          <Segmented value={p.mode} onChange={p.onMode} items={MODES} />
        </div>
      )}
      {p.groups ? (
        <div className="note" id="ds-groups">
          {p.groups}
        </div>
      ) : (
        <div className="field" style={{ maxWidth: '220px' }}>
          <label className="field__label" htmlFor="ds-on">
            Ημερομηνία απόλυσης
          </label>
          <DateField
            id="ds-on"
            className="ui-input"
            max={p.max}
            value={p.on}
            onChange={(ev: ValueEvent) => ev.target.value && p.onOn(ev.target.value)}
          />
        </div>
      )}
    </>
  );
}

/** The men who stay, with one tick changed. */
function toggled(keep: ReadonlySet<number>, id: number): Set<number> {
  const n = new Set(keep);
  if (!n.delete(id)) n.add(id);
  return n;
}

/** The note under the list: when they leave and, with the ΗΚΑΙ open, where they are written. */
function dischargeNote({ own, on, today }: { own: boolean; on: ISODate; today: ISODate }, hkai: boolean) {
  return (
    <div className="note">
      {own
        ? 'Ο καθένας βγαίνει εκτός δύναμης τη μέρα του (όσοι έχουν περάσει, τώρα)'
        : on <= today
          ? 'Βγαίνουν εκτός δύναμης τώρα'
          : 'Μένουν σε δύναμη ως τις ' + dm(addDays(on, -1)) + ' και βγαίνουν μόνοι τους στις ' + dm(on)}
      {hkai ? (
        <>, με λόγο ΑΠΟΛΥΣΗ, και γράφονται στις 2. ΔΙΑΓΡΑΦΕΣ της {HK()}. Αναιρείται με μία αναίρεση.</>
      ) : (
        ', με λόγο ΑΠΟΛΥΣΗ. Αναιρείται με μία αναίρεση.'
      )}
    </div>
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
  // an ΕΠΟΠ or ΟΒΑ still has the ΕΣΣΟ of his old θητεία: he starts unticked and has no day of his own
  const con = useMemo(() => conscriptsOf(state, people), [people, state.settings.lists]);
  const [keep, setKeep] = useState(() => new Set(people.filter((p) => !con.includes(p)).map((p) => p.id)));
  const ticked = useMemo(() => people.filter((p) => !keep.has(p.id)), [people, keep]);
  const pids = ticked.map((p) => p.id);
  const { plan, mode, setPick, mine, own } = useDischargeDays(state, con, ticked);
  const miss = !pids.length ? 'Διάλεξε τουλάχιστον έναν' : '';
  const toggle = (id: number) => setKeep((k) => toggled(k, id));
  const go = async () => {
    const r = dischargeRun(esso, { own, mine, on, today }, pids);
    if (!(await run(r.cmd, false))) return;
    toast({ text: r.text });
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
      <DayPick
        choose={plan.all}
        mode={mode}
        onMode={setPick}
        groups={own ? groupsText(mine.groups) : ''}
        on={on}
        max={addDays(today, 366)}
        onOn={setOn}
      />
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
      {fnShown(state.settings, 'weapons') && <HeldAlert pids={pids} />}
      {dischargeNote({ own, on, today }, fnShown(state.settings, 'hkai'))}
    </Dialog>
  );
}
