// The fields of the «Νέο όπλο / Νέο υλικό / Αλλαγή» dialog, in five sections.
// Purpose: `AssetFields` draws the basics (category, type, number, quantity, own fields), the place, the maintenance, the
//   usual accessories (ticks with a quantity) and the notes of one item.
// Does NOT: hold the form (the dialog does) or save.
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts AssetEditDialog, #346, redesign #382
//   Michael 24/11). Split from AssetEditDialog.tsx to keep each function under the size limit.
// Covering test: test/screens-assets.test.ts, test/oplismos-redesign.test.ts.
import { useState, type ReactNode } from 'react';
import { normGreek } from '../../../../core/lib/text';
import type { AssetCat, AssetCfg } from '../../../../core/model/assets';
import type { AssetRow } from '../../../../core/assets/assets';
import { Alert, Button, DateField, Select, type ValueEvent } from '../../../shared/ui';
import { onDate } from '../model/assetForm';
import type { AssetForm, TextKey } from '../model/assetEditForm';
import { ExtraFields } from './ExtraFields';

/** One text field of the form. */
export function TextField(p: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  ph?: string;
  max?: number;
  focus?: boolean;
}) {
  return (
    <div className="field" style={p.max ? { maxWidth: p.max + 'px' } : undefined}>
      <label className="field__label" htmlFor={'ae-' + p.id}>
        {p.label}
      </label>
      <input
        id={'ae-' + p.id}
        className="ui-input"
        value={p.value}
        disabled={!!p.disabled}
        placeholder={p.ph || ''}
        data-autofocus={p.focus ? '' : undefined}
        onChange={(e) => p.onChange(e.target.value)}
      />
    </div>
  );
}

/** A titled section of the form. */
function Sec({ t, children }: { t: string; children: ReactNode }) {
  return (
    <section className="op__sec">
      <h4 className="op__sech">{t}</h4>
      {children}
    </section>
  );
}

/** «−  2  +»: the quantity of an accessory. */
function Stepper({ v, on, label }: { v: number; on: (n: number) => void; label: string }) {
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

/** What every section needs. */
interface SecProps {
  f: AssetForm;
  cat: AssetCat | undefined;
  weapon: boolean;
  text: (k: TextKey) => (v: string) => void;
  set: <K extends keyof AssetForm>(k: K, v: AssetForm[K]) => void;
}

/** Props of `AssetFields`. */
export interface AssetFieldsProps {
  f: AssetForm;
  cfg: AssetCfg;
  /** The record being changed (empty = a new one). */
  row?: AssetRow;
  /** What the dialog is for: weapons or material (a new item; a change reads it from the category). */
  kind: string;
  /** Holders of the same number (empty = no double). */
  dupHolders: string[];
  /** The type is typed as a new one («+ Νέος τύπος…»). */
  newT: boolean;
  setNewT: (v: boolean) => void;
  set: <K extends keyof AssetForm>(k: K, v: AssetForm[K]) => void;
  /** The accessories were touched: the list is written, not the old text. */
  touchAccs: () => void;
}

const NEWT = '\u0001new';

/** The type: a list of the category, or a new one typed by hand. */
function TypeField({ f, cat, weapon, set, newT, setNewT }: SecProps & Pick<AssetFieldsProps, 'newT' | 'setNewT'>) {
  const types = cat?.types || [];
  const known = !f.type || types.some((t) => normGreek(t) === normGreek(f.type));
  const noun = weapon ? 'τύπος' : 'είδος';
  return (
    <div className="field">
      <label className="field__label" htmlFor="ae-type">
        {weapon ? 'Τύπος' : 'Είδος'}
      </label>
      {newT ? (
        <>
          <div className="op__newt">
            <input
              id="ae-type"
              className="ui-input"
              aria-label="Νέος τύπος"
              value={f.type}
              placeholder={weapon ? 'π.χ. G3A3' : 'π.χ. Διόπτρα νυκτός'}
              // biome-ignore lint/a11y/noAutofocus: the user just chose «+ Νέος …»; the box is the next step
              autoFocus
              onChange={(e) => set('type', e.target.value)}
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setNewT(false);
                set('type', '');
              }}
            >
              Από τη λίστα
            </Button>
          </div>
          <span className="field__help">Θα μπει και στη λίστα τύπων της κατηγορίας.</span>
        </>
      ) : (
        <Select
          id="ae-type"
          className="ui-input"
          value={f.type}
          onChange={(e: ValueEvent) => {
            const v = e.target.value;
            if (v === NEWT) {
              setNewT(true);
              set('type', '');
            } else set('type', v);
          }}
        >
          <option value="">—</option>
          {!known && <option value={f.type}>{f.type}</option>}
          {types.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
          <option value={NEWT} data-keep>
            + Νέος {noun}…
          </option>
        </Select>
      )}
    </div>
  );
}

/** Category, type, number, quantity, the warning about a doubled number, and the own fields of the category. */
function BasicSection(p: SecProps & Pick<AssetFieldsProps, 'cfg' | 'newT' | 'setNewT' | 'kind' | 'dupHolders'> & { linked: boolean; own: (c: AssetCat) => boolean }) {
  const { f, cat, weapon, text, set, cfg, own, linked, dupHolders } = p;
  return (
    <Sec t="Βασικά">
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor="ae-cat">
            Κατηγορία
          </label>
          <Select
            id="ae-cat"
            className="ui-input"
            value={f.cat}
            onChange={(e: ValueEvent) => {
              set('cat', e.target.value);
              p.setNewT(false);
            }}
          >
            {cfg.cats.filter(own).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <TypeField {...p} />
        <TextField
          id="no"
          label={weapon ? 'Αριθμός όπλου *' : 'Σειριακός'}
          value={f.no}
          onChange={text('no')}
          disabled={linked}
          ph={weapon ? 'αριθμός όπλου' : 'αν έχει'}
          focus
        />
        {!weapon && <TextField id="qty" label="Ποσότητα" value={f.qty} onChange={text('qty')} ph="1" max={100} />}
      </div>
      {dupHolders.length > 0 && (
        <Alert tone="warn">Ο αριθμός υπάρχει ήδη στο μητρώο ({dupHolders.join(', ')}). Μπορείς να συνεχίσεις.</Alert>
      )}
      <ExtraFields fields={cat?.fields || []} values={f.extra} idPrefix="ae-x-" onChange={(v) => set('extra', v)} />
    </Sec>
  );
}

/** Maintenance every N months, the last and the next date, and «war only». */
function MaintSection({ f, cat, text, set }: SecProps) {
  return (
    <Sec t="Συντήρηση">
      <div className="field-row">
        <TextField
          id="every"
          label="Κάθε (μήνες)"
          value={f.every}
          onChange={text('every')}
          ph={cat?.every ? cat.every + ' (της κατηγορίας)' : ''}
          max={170}
        />
        <div className="field">
          <label className="field__label" htmlFor="ae-last">
            Τελευταία
          </label>
          <DateField id="ae-last" value={f.last} onChange={onDate(text('last'))} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ae-next">
            Επόμενη
          </label>
          <DateField id="ae-next" value={f.next} onChange={onDate(text('next'))} />
        </div>
        <label className="check op__war">
          <input type="checkbox" checked={f.warOnly} onChange={(e) => set('warOnly', e.target.checked)} />
          <span>Μόνο εμπόλεμη περίοδο</span>
        </label>
      </div>
    </Sec>
  );
}

/** The usual accessories of the category (ticks with a quantity) and the ones the item has more. */
function AccSection({ f, cat, set, touchAccs }: SecProps & Pick<AssetFieldsProps, 'touchAccs'>) {
  const [addAcc, setAddAcc] = useState<string | null>(null);
  const same = (a: string, b: string) => normGreek(a) === normGreek(b);
  const setAcc = (name: string, qty: number | null) => {
    touchAccs();
    set(
      'accs',
      qty == null
        ? f.accs.filter((y) => !same(y.name, name))
        : f.accs.some((y) => same(y.name, name))
          ? f.accs.map((y) => (same(y.name, name) ? { ...y, qty } : y))
          : [...f.accs, { name, qty }],
    );
  };
  const opts = (cat?.accs || []).map((x) => ({ name: x.name, def: Math.max(1, x.qty || 1) }));
  for (const x of f.accs) if (!opts.some((y) => same(y.name, x.name))) opts.push({ name: x.name, def: 1 });
  const done = (name: string) => {
    if (name.trim()) setAcc(name.trim(), 1);
    setAddAcc(null);
  };
  return (
    <Sec t="Παρελκόμενα">
      <div className="op__accg">
        {opts.map((o) => {
          const on = f.accs.find((y) => same(y.name, o.name));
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
    </Sec>
  );
}

/** The fields. */
export function AssetFields(p: AssetFieldsProps) {
  const { f, cfg, row, kind } = p;
  const cat: AssetCat | undefined = cfg.cats.find((c) => c.id === f.cat);
  const weapon = (cat?.kind || kind) === 'weapon';
  const text = (k: TextKey) => (v: string) => p.set(k, v);
  const sp: SecProps = { f, cat, weapon, text, set: p.set };
  const own = (c: AssetCat) => c.kind === kind || c.id === row?.a.cat;
  return (
    <div className="op__form" data-asset-form="">
      {!!row?.link && (
        <p className="note" style={{ margin: 0 }}>
          Κύριο όπλο από το Δυναμολόγιο: ο αριθμός αλλάζει από την καρτέλα «Όπλα ανά άτομο»· ο τύπος και η θέση
          οπλοβαστού αλλάζουν και από εδώ και ακολουθούν στο Δυναμολόγιο.
        </p>
      )}
      <BasicSection {...sp} {...p} linked={!!row?.link} own={own} />
      <Sec t="Θέση">
        <div className="field-row">
          {weapon && <TextField id="rack" label="Οπλοβαστός" value={f.rack} onChange={text('rack')} ph="Ε" max={120} />}
          {weapon && (
            <TextField id="wpos" label="Θέση οπλοβαστού" value={f.wpos} onChange={text('wpos')} ph="23" max={140} />
          )}
          <TextField
            id="place"
            label="Θέση (κιβώτιο, αποθήκη…)"
            value={f.place}
            onChange={text('place')}
            ph="π.χ. ΚΙΒΩΤΙΟ 53"
          />
          <TextField
            id="fileWord"
            label="Λέξη θέσης στο αρχείο μονάδας"
            value={f.fileWord}
            onChange={text('fileWord')}
            ph="π.χ. Α.Ο"
          />
        </div>
      </Sec>
      <MaintSection {...sp} />
      <AccSection {...sp} touchAccs={p.touchAccs} />
      <Sec t="Παρατηρήσεις">
        <TextField id="note" label="Παρατηρήσεις" value={f.note} onChange={text('note')} />
      </Sec>
    </div>
  );
}
