// Small parts that every register form uses: a titled section, the quantity stepper and the type field.
// Purpose: `Sec` (section with a title), `Stepper` («−  2  +»), `TypeField` (a list of types, or «+ Νέος τύπος…» typed by
//   hand) and `AccPicker` (the usual accessories as ticks with a quantity, and «+ Άλλο παρελκόμενο…»).
// Does NOT: hold the form (the dialog does) or save.
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts, #383, Michael 24/11): the weapon,
//   material and vehicle dialogs now share these pieces, so a change is made once.
// Covering test: test/oplismos-redesign.test.ts, test/oximata-redesign.test.ts.
import { useState, type ReactNode } from 'react';
import { normGreek } from '../../../../core/lib/text';
import type { AssetCat } from '../../../../core/model/assets';
import { Button, Select, type ValueEvent } from '../../../shared/ui';

/** A titled section of a form. */
export function Sec({ t, children }: { t: string; children: ReactNode }) {
  return (
    <section className="op__sec">
      <h4 className="op__sech">{t}</h4>
      {children}
    </section>
  );
}

/** «−  2  +»: the quantity of an accessory. */
export function Stepper({ v, on, label }: { v: number; on: (n: number) => void; label: string }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would add a border and a legend; the group only names the stepper
    <span className="op__step" role="group" aria-label={'Ποσότητα: ' + label}>
      <button type="button" aria-label="Λιγότερα" disabled={v <= 1} onClick={() => on(v - 1)}>
        −
      </button>
      <output>{v}</output>
      <button type="button" aria-label="Περισσότερα" disabled={v >= 999} onClick={() => on(v + 1)}>
        +
      </button>
    </span>
  );
}

const NEWT = '\u0001new';

/** Props of `TypeField`. */
export interface TypeFieldProps {
  id: string;
  label: string;
  /** The types of the category. */
  types: string[];
  value: string;
  onChange: (v: string) => void;
  /** The type is typed as a new one («+ Νέος τύπος…»). */
  newT: boolean;
  setNewT: (v: boolean) => void;
  /** Placeholder of the box for a new type. */
  ph: string;
  /** Text of the last item of the list. */
  newLabel: string;
}

/** The type: a list of the category, or a new one typed by hand (it also joins the list when saved). */
export function TypeField({ id, label, types, value, onChange, newT, setNewT, ph, newLabel }: TypeFieldProps) {
  const known = !value || types.some((t) => normGreek(t) === normGreek(value));
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      {newT ? (
        <>
          <div className="op__newt">
            <input
              id={id}
              className="ui-input"
              aria-label="Νέος τύπος"
              value={value}
              placeholder={ph}
              // biome-ignore lint/a11y/noAutofocus: the user just chose «+ Νέος …»; the box is the next step
              autoFocus
              onChange={(e) => onChange(e.target.value)}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setNewT(false);
                onChange('');
              }}
            >
              Από τη λίστα
            </Button>
          </div>
          <span className="field__help">Θα μπει και στη λίστα τύπων της κατηγορίας.</span>
        </>
      ) : (
        <Select
          id={id}
          className="ui-input"
          value={value}
          onChange={(e: ValueEvent) => {
            const v = e.target.value;
            if (v === NEWT) {
              setNewT(true);
              onChange('');
            } else onChange(v);
          }}
        >
          <option value="">—</option>
          {!known && <option value={value}>{value}</option>}
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
          <option value={NEWT} data-keep>
            {newLabel}
          </option>
        </Select>
      )}
    </div>
  );
}

/** One accessory with its quantity. */
export interface AccItem {
  name: string;
  qty: number;
}

/** Props of `AccPicker`. */
export interface AccPickerProps {
  cat: AssetCat | undefined;
  value: AccItem[];
  /** Called with the new list; the form marks the accessories as touched. */
  onChange: (list: AccItem[]) => void;
}

const same = (a: string, b: string) => normGreek(a) === normGreek(b);

/** The usual accessories of the category (ticks with a quantity) and the ones the item has more. */
export function AccPicker({ cat, value, onChange }: AccPickerProps) {
  const [addAcc, setAddAcc] = useState<string | null>(null);
  const setAcc = (name: string, qty: number | null) =>
    onChange(
      qty == null
        ? value.filter((y) => !same(y.name, name))
        : value.some((y) => same(y.name, name))
          ? value.map((y) => (same(y.name, name) ? { ...y, qty } : y))
          : [...value, { name, qty }],
    );
  const opts = (cat?.accs || []).map((x) => ({ name: x.name, def: Math.max(1, x.qty || 1) }));
  for (const x of value) if (!opts.some((y) => same(y.name, x.name))) opts.push({ name: x.name, def: 1 });
  const done = (name: string) => {
    if (name.trim()) setAcc(name.trim(), 1);
    setAddAcc(null);
  };
  return (
    <div className="op__accg">
      {opts.map((o) => {
        const on = value.find((y) => same(y.name, o.name));
        return (
          <div key={o.name} className="op__acc">
            <label className="check">
              <input type="checkbox" checked={!!on} onChange={(e) => setAcc(o.name, e.target.checked ? o.def : null)} />
              <span>{o.name}</span>
            </label>
            {on && <Stepper v={on.qty} label={o.name} on={(n) => setAcc(o.name, n)} />}
          </div>
        );
      })}
      {addAcc === null ? (
        <Button size="sm" variant="outline" className="op__addacc" onClick={() => setAddAcc('')}>
          + Άλλο παρελκόμενο…
        </Button>
      ) : (
        <div className="op__newt">
          <input
            className="ui-input"
            aria-label="Νέο παρελκόμενο"
            value={addAcc}
            placeholder="π.χ. Σκόπευτρο"
            // biome-ignore lint/a11y/noAutofocus: the user just pressed «+ Άλλο παρελκόμενο…»; the box is the next step
            autoFocus
            onChange={(e) => setAddAcc(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                done(addAcc);
              }
            }}
          />
          <Button size="sm" disabled={!addAcc.trim()} why="Λείπει: όνομα παρελκομένου" onClick={() => done(addAcc)}>
            Πρόσθεσε
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAddAcc(null)}>
            Άκυρο
          </Button>
        </div>
      )}
    </div>
  );
}
