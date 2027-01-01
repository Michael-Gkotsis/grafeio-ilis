// «Μέρες ειδοποίησης…» (B21): how many days before the end each kind shows, a finer number per item, and the days of «Σήμερα».
// Purpose: `DaysDialog` edits a draft (model/daysDraft.ts) and saves it with ONE `setSettings` (one undo); «Όπως τα έφερε η
//   εφαρμογή» empties the draft.
// Does NOT: find the ends or know the defaults itself (core/ends/endDays.ts, daysDraft.ts).
// Owner layer: renderer/pages/ends. Covering test: test/pe1-ends-screen.test.ts, test/pe1-ends-view.test.ts.
import { useState } from 'react';
import { fieldsFor, typeOf } from '../../../../core/people/ownFields';
import { OwnFieldsDialog } from '../../../features/own-fields';
import { END_KIND_WORD, END_KINDS, END_MAX, TODAY_MAX } from '../../../../core/ends/endDays';
import type { EndRow } from '../../../../core/ends/types';
import type { EndKind } from '../../../../core/model/endDays';
import { endKindsShown } from '../../../shared/lib/openSide';
import { isShown } from '../../../shared/lib/shown';
import { useStore } from '../../../shared/model';
import { Button, Dialog, Switch, useToast } from '../../../shared/ui';
import {
  draftOf,
  itemDays,
  itemNames,
  resetShown,
  setItemDays,
  setKindDays,
  setTodayDays,
  switchKind,
  toSaved,
  type DaysDraft,
} from '../model/daysDraft';

/** The line of each kind: the words of B21. Every kind has a line since PA.4 (the benefit measures). */
const KIND_LINE: Partial<Record<EndKind, string>> = {
  absence: 'Απουσίες (η μέρα του ορίου)',
  leave: 'Άδειες στρατιωτών',
  med: 'Ιατρικά',
  pun: 'Ποινές',
  move: 'Κινήσεις',
  cadre: 'Στελέχη: άδειες και καταστάσεις',
  measure: 'Ευεργετικά μέτρα του στελέχους',
  apal: 'Απαλλαγές στελεχών (τελευταία μέρα)',
  esso: 'Απόλυση ΕΣΣΟ',
  skip: 'Εξαιρέσεις «Χωρίς υπηρεσία ως…»',
  tap: 'ΤΑΠ που πρέπει να δοθούν',
  discharge: 'Απόλυση κάθε στρατιώτη (ακριβής μέρα)',
  own: 'Δικά μου πεδία με ημερομηνία',
};

const num = (v: string): number => (v === '' ? 0 : Number(v));

/** A number field with «μέρες» after it. */
function Days({
  value,
  max,
  label,
  onChange,
  disabled,
}: {
  value: number;
  max: number;
  label: string;
  onChange: (n: number) => void;
  disabled?: boolean;
}) {
  return (
    <span className="ends__days">
      <input
        className="ui-input ends__num"
        type="number"
        min={0}
        max={max}
        aria-label={label}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(num(e.target.value))}
      />
      <span>μέρες</span>
    </span>
  );
}

/** The own date fields have their switch only: each field has its own days, set in «Δικά μου πεδία…». */
function OwnLine({ d, set, onFields }: { d: DaysDraft; set: (d: DaysDraft) => void; onFields: () => void }) {
  const on = d.kinds.own !== false;
  return (
    <li className="ends__kind">
      <div className="ends__kindhead">
        <b>{KIND_LINE.own}</b>
        <Switch checked={on} onChange={(v) => set(switchKind(d, 'own', v))} label={'Ειδοποίηση: ' + END_KIND_WORD.own}>
          {on ? 'Ανοιχτό' : 'Κλειστό'}
        </Switch>
        <span>κάθε πεδίο έχει τις δικές του μέρες</span>
        <Button size="sm" variant="ghost" onClick={onFields}>
          Δικά μου πεδία…
        </Button>
      </div>
    </li>
  );
}

/** One kind: its switch, its number and the numbers of its items. */
function KindLine({
  kind,
  d,
  rows,
  set,
}: {
  kind: EndKind;
  d: DaysDraft;
  rows: readonly EndRow[];
  set: (d: DaysDraft) => void;
}) {
  const v = d.kinds[kind];
  const names = itemNames(kind, rows);
  return (
    <li className="ends__kind">
      <div className="ends__kindhead">
        <b>{KIND_LINE[kind] ?? END_KIND_WORD[kind]}</b>
        <Switch
          checked={v !== false}
          onChange={(on) => set(switchKind(d, kind, on))}
          label={'Ειδοποίηση: ' + END_KIND_WORD[kind]}
        >
          {v === false ? 'Κλειστό' : 'Ανοιχτό'}
        </Switch>
        <Days
          value={v === false ? 0 : v}
          max={END_MAX}
          label={'Μέρες ειδοποίησης: ' + END_KIND_WORD[kind]}
          disabled={v === false}
          onChange={(n) => set(setKindDays(d, kind, n))}
        />
      </div>
      {v !== false && names.length > 0 && (
        <details className="ends__items">
          <summary>ανά είδος</summary>
          <ul>
            {names.map((name) => {
              const x = itemDays(d, kind, name);
              return (
                <li key={name}>
                  <span>{name}</span>
                  <Days
                    value={x.n}
                    max={END_MAX}
                    label={'Μέρες ειδοποίησης: ' + name}
                    onChange={(n) => set(setItemDays(d, kind, name, n))}
                  />
                  {x.own && (
                    <Button size="sm" variant="ghost" onClick={() => set(setItemDays(d, kind, name, null))}>
                      Όπως το είδος
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </li>
  );
}

/** The window of the days of warning. `rows` = the ends now, for the items a kind lists. */
export function DaysDialog({ rows, onClose }: { rows: readonly EndRow[]; onClose: () => void }) {
  const { state, run, undoMark } = useStore();
  const toast = useToast();
  const [d, setD] = useState<DaysDraft>(() => draftOf(state.settings.endDays));
  const [fields, setFields] = useState(false);
  // the line of the own fields only when the office has a date field that warns
  const own = (['p', 'c'] as const).some((w) =>
    fieldsFor(state, w).some((f) => typeOf(f) === 'date' && f.warn !== undefined),
  );
  // only the kinds of open functions and sides; the numbers of the others stay as they are
  const kinds = endKindsShown(state.settings, END_KINDS).filter((k) => KIND_LINE[k] && (k !== 'own' || own));
  const home = isShown(state.settings, 'home');
  const save = async () => {
    if (
      !(await run({ t: 'setSettings', settings: { endDays: toSaved(d) }, text: 'μέρες ειδοποίησης των λήξεων' }, false))
    )
      return;
    onClose();
    toast({ text: 'Οι μέρες ειδοποίησης αποθηκεύτηκαν.', actions: [undoMark()] });
  };
  // in place of this window, so what is written here stays
  if (fields) return <OwnFieldsDialog onClose={() => setFields(false)} />;
  return (
    <Dialog
      title="Μέρες ειδοποίησης"
      // why: after «Δικά μου πεδία…» the window is drawn again and must still ask before it loses what is written
      dirty={JSON.stringify(toSaved(d)) !== JSON.stringify(toSaved(draftOf(state.settings.endDays))) || undefined}
      description="Πόσες μέρες πριν από τη λήξη αρχίζει να φαίνεται κάθε είδος. Η πρώτη μέρα είναι ανοιχτό χρώμα, η τελευταία γεμάτο."
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={() => setD(resetShown(state.settings.endDays, kinds, home))}>
            Όπως τα έφερε η εφαρμογή
          </Button>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={save}>Αποθήκευση</Button>
        </>
      }
    >
      <ul className="ends__kinds">
        {kinds.map((k) =>
          k === 'own' ? (
            <OwnLine key={k} d={d} set={setD} onFields={() => setFields(true)} />
          ) : (
            <KindLine key={k} kind={k} d={d} rows={rows} set={setD} />
          ),
        )}
        {home && (
          <li className="ends__kind">
            <div className="ends__kindhead">
              <b>Στο «Σήμερα»</b>
              <span>Δείξε τις λήξεις ως</span>
              <Days
                value={d.today}
                max={TODAY_MAX}
                label="Μέρες μπροστά στο Σήμερα"
                onChange={(n) => setD(setTodayDays(d, n))}
              />
              <span>μπροστά, σαν δουλειά της μέρας</span>
            </div>
          </li>
        )}
      </ul>
    </Dialog>
  );
}
