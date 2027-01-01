// Έντυπα › the look of a column (Michael, 22/10). A status column: how each status is written (ΕΑ, ΕΥ, ΑΔΕΙΑ…) and
// which ones. A «Συνδυασμός» column: which items and in what form, e.g. ΣΤΡ (ΜΧ).
// Purpose: `ColOptsEditor`, `StatusFmt`.
// Does NOT: write the text of a cell (core/reports: `stText`, `comboOf`, `comboHead`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/report-status-new.test.ts, test/report-stnew.test.ts, test/rep-page.test.ts.
import { ownDefs } from '../../../../../core/reports/ownCols';
import type { AppState } from '../../../../../core/model/state';
import type { RecOf } from '../../../../../core/reports/recTypes';
import type { XOffer } from '../../model/xOffer';
import { Fragment, useState } from 'react';
import { addDays } from '../../../../../shared/dates';
import type { Status } from '../../../../../shared/domain';
import {
  ST_FMTS,
  ST_TAGS,
  comboFields,
  comboFmts,
  comboHead,
  comboOf,
  isStatusField,
  stText,
  type ColOpts,
  type RepKind,
} from '../../../../../shared/reports';
import type { Settings } from '../../../../../core/model/settings';
import { fieldShown, shortNamed, typeShown } from '../../model/repShown';
import { useStore } from '../../../../shared/model';
import { Button, Icon, Select } from '../../../../shared/ui';

// Samples for the list of forms: what will be written, with statuses of the kind of the column
const SAMPLE: Record<string, [Status['type'], string?][]> = {
  smed: [['EA'], ['EY']],
  sabs: [['LEAVE'], ['SICK']],
  spun: [['PUN', 'Περιορισμός']],
  sother: [['STEP'], ['NOS']],
  sout: [['OUT'], ['DN']],
};
function sampleText(st: Hide, f: string, fmt: string, today: string): string {
  const all = SAMPLE[f] || [['EA'], ['LEAVE'], ['PUN', 'Περιορισμός']];
  const open = all.filter(([type]) => typeShown(st, type));
  const list = open.length ? open : all;
  return [
    ...new Set(
      list.map(([type, kind]) =>
        stText({ type, kind, from: addDays(today, -2), to: addDays(today, 3) }, fmt, undefined, today).toUpperCase(),
      ),
    ),
  ].join(', ');
}

type Hide = Pick<Settings, 'hide'>;
const CUSTOM = '#own'; // «Δική σου μορφή…» in the lists

/** Props of `StatusFmt`. */
export interface StatusFmtProps {
  /** The field of the column (`smed`, `sabs`, `status`…): it decides the samples. */
  f: string;
  /** The saved form; nothing = the first ready one. */
  sf?: string;
  onChange: (sf?: string) => void;
  id?: string;
  /** 'new' = only the statuses that start on the day. */
  st?: 'new';
  onSt?: (st?: 'new') => void;
  /** The filter of step 4 «μόνο όσα δηλώθηκαν τη μέρα» is on: it holds for every column. */
  stNew?: boolean;
}

/** «Πώς γράφεται» of a status column (a ready form or the user's own) and «Ποιες». */
export function StatusFmt({ f, sf, onChange, id, st, onSt, stNew }: StatusFmtProps) {
  const { state, today } = useStore();
  const hide = state.settings;
  const preset = sf == null || ST_FMTS.includes(sf);
  const [own, setOwn] = useState(!preset);
  const v = own ? CUSTOM : (sf ?? ST_FMTS[0]);
  return (
    <span className="rep-colopt">
      <span className="rep-colopt__l">Πώς γράφεται</span>
      <Select
        className="ui-select"
        aria-label="Πώς γράφεται η κατάσταση"
        value={v}
        onChange={(e) => {
          const x = e.target.value;
          if (x === CUSTOM) {
            setOwn(true);
            onChange(sf || ST_FMTS[0]);
          } else {
            setOwn(false);
            onChange(x === ST_FMTS[0] ? undefined : x);
          }
        }}
      >
        {ST_FMTS.map((x) => (
          <option key={x} value={x}>
            {sampleText(hide, f, x, today)}
          </option>
        ))}
        <option value={CUSTOM}>Δική σου μορφή…</option>
      </Select>
      {onSt && (
        <>
          <span className="rep-colopt__l">Ποιες</span>
          <Select
            className="ui-select"
            aria-label="Ποιες καταστάσεις"
            disabled={!!stNew}
            value={stNew ? 'new' : st || 'on'}
            onChange={(e) => onSt(e.target.value === 'new' ? 'new' : undefined)}
          >
            <option value="on">Όσες ισχύουν τη μέρα</option>
            <option value="new">Μόνο όσες ξεκινούν τη μέρα</option>
          </Select>
          {stNew && <small className="muted">από το «Ποιοι μπαίνουν»</small>}
        </>
      )}
      {own && (
        <>
          <input
            id={id}
            className="ui-input rep-colopt__fmt"
            aria-label="Δική σου μορφή κατάστασης"
            placeholder={'π.χ. {ΚΩΔ} ΕΩΣ {ΕΩΣ}'}
            value={sf || ''}
            onChange={(e) => onChange(e.target.value)}
          />
          <small className="muted rep-colopt__help">
            {ST_TAGS.map((t) => '{' + t.tag + '} ' + t.help).join(' · ')}
            {'. Τώρα: '}
            {sampleText(hide, f, sf || '', today) || '—'}
          </small>
        </>
      )}
    </span>
  );
}

interface ComboFmtProps {
  kind: RepKind;
  o?: ColOpts;
  onChange: (o: ColOpts) => void;
  /** The columns of «Αναλύσεις» of the table; `of` = it is a table of records, so they are the only items. */
  x?: XOffer;
  of?: RecOf;
}

// the items of a combination: those that have a name here, and those offered
function comboItems(state: AppState, kind: RepKind, x: XOffer | undefined, of: RecOf | undefined) {
  const own = of ? [] : ownDefs(state, kind);
  const mine = [...own, ...(x?.all || [])];
  const old = of ? [] : comboFields(kind, own);
  const offered = [...old.filter((f) => fieldShown(state.settings, kind, f.k)), ...(x?.offered || [])];
  const all = [...old, ...(x?.all || [])].map((f) => ({ ...f, label: shortNamed(state.settings, f.label) }));
  return { mine, all, offered };
}

// «Συνδυασμός»: the items {1}, {2}… (up to 5) and the form that joins them
function ComboFmt({ kind, o, onChange, x, of }: ComboFmtProps) {
  const c = comboOf(o);
  const { state } = useStore();
  const { mine, all, offered } = comboItems(state, kind, x, of);
  const fmts = comboFmts(c.parts.length);
  const [own, setOwn] = useState(!fmts.includes(c.fmt));
  const set = (x: Partial<ColOpts>) => onChange({ ...(o || {}), ...c, ...x });
  const setParts = (parts: string[]) => {
    const f2 = comboFmts(parts.length);
    set({ parts, fmt: own || f2.includes(c.fmt) ? c.fmt : f2[Math.max(0, fmts.indexOf(c.fmt))] || f2[0] });
  };
  // the items offered, and the one this place of the combination has
  const opts = (current: string) =>
    all
      .filter((f) => f.k === current || offered.some((x) => x.k === f.k))
      .map((f) => (
        <option key={f.k} value={f.k}>
          {f.label}
        </option>
      ));
  const hasSt = c.parts.some((k) => isStatusField(k));
  return (
    <span className="rep-colopt rep-colopt--combo">
      <span className="rep-colopt__l">Στοιχεία</span>
      {c.parts.map((k, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
        <Fragment key={i}>
          <b className="rep-colopt__n">
            {'{'}
            {i + 1}
            {'}'}
          </b>
          <Select
            className="ui-select"
            aria-label={'Στοιχείο ' + (i + 1) + ' του συνδυασμού'}
            value={k}
            onChange={(e) => setParts(c.parts.map((x, j) => (j === i ? e.target.value : x)))}
          >
            {opts(k)}
          </Select>
          {c.parts.length > 1 && (
            <button
              type="button"
              className="rep-picks__x"
              aria-label={'Βγάλε το στοιχείο ' + (i + 1)}
              onClick={() => setParts(c.parts.filter((_, j) => j !== i))}
            >
              {Icon.x}
            </button>
          )}
        </Fragment>
      ))}
      <Button
        size="sm"
        variant="ghost"
        disabled={c.parts.length >= 5}
        why="Ως 5 στοιχεία"
        onClick={() => setParts([...c.parts, offered.find((f) => !c.parts.includes(f.k))?.k || (of ? c.parts[0] : 'last')])}
      >
        + Στοιχείο
      </Button>
      <span className="rep-colopt__l">Μορφή</span>
      <Select
        className="ui-select"
        aria-label="Μορφή του συνδυασμού"
        value={own ? CUSTOM : c.fmt}
        onChange={(e) => {
          const x = e.target.value;
          if (x === CUSTOM) setOwn(true);
          else {
            setOwn(false);
            set({ fmt: x });
          }
        }}
      >
        {fmts.map((x) => (
          <option key={x} value={x}>
            {comboHead(kind, { parts: c.parts }, x, mine)}
          </option>
        ))}
        <option value={CUSTOM}>Δική σου μορφή…</option>
      </Select>
      {own && (
        <>
          <input
            className="ui-input rep-colopt__fmt"
            aria-label="Δική σου μορφή συνδυασμού"
            placeholder={'π.χ. {1} ({2})'}
            value={c.fmt}
            onChange={(e) => set({ fmt: e.target.value })}
          />
          <small className="muted rep-colopt__help">
            {
              '{1}, {2}… είναι τα στοιχεία με τη σειρά. Ό,τι άλλο γράψεις μένει όπως είναι. Αν ένα στοιχείο είναι κενό, φεύγουν οι άδειες παρενθέσεις.'
            }
          </small>
        </>
      )}
      {hasSt && <StatusFmt f="status" sf={o?.sf} onChange={(sf) => onChange({ ...(o || {}), ...c, sf })} />}
    </span>
  );
}

/** Props of `ColOptsEditor`. `set(o, h)`: the new options and (for a «Συνδυασμός») the heading, when it was the automatic one. */
export interface ColOptsEditorProps {
  kind: RepKind;
  c: { f: string; h: string; o?: ColOpts };
  set: (o: ColOpts | undefined, h: string) => void;
  stNew?: boolean;
  x?: XOffer;
  of?: RecOf;
}

/** The options under a column: of a «Συνδυασμός», of a status column, or nothing. */
export function ColOptsEditor({ kind, c, set, stNew, x, of }: ColOptsEditorProps) {
  const { state } = useStore();
  const head = (o?: ColOpts) => comboHead(kind, o, undefined, [...ownDefs(state, kind), ...(x?.all || [])]);
  if (c.f === 'combo')
    return (
      <ComboFmt kind={kind} o={c.o} x={x} of={of} onChange={(o) => set(o, !c.h || c.h === head(c.o) ? head(o) : c.h)} />
    );
  if (isStatusField(c.f)) {
    const put = (x: Partial<ColOpts>) => {
      const o: ColOpts = { ...(c.o || {}), ...x };
      if (o.sf == null) delete o.sf;
      if (!o.st) delete o.st;
      set(o.sf == null && !o.st ? undefined : o, c.h);
    };
    return (
      <StatusFmt
        f={c.f}
        sf={c.o?.sf}
        st={c.o?.st}
        stNew={stNew}
        onChange={(sf) => put({ sf })}
        onSt={c.f === 'stype' ? undefined : (st) => put({ st })}
      />
    );
  }
  return null;
}
