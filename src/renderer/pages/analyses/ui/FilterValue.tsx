// The second step of «+ μόνο…»: the value of the chosen field and the filter it makes.
//
// Purpose: `FilterValue`: a yes-no field offers Ναι / Όχι; a list field offers the values that exist in the rows
//   (checkboxes); a number or a date offers «τουλάχιστον / το πολύ / από–ως».
// Does NOT: add the filter to the question (the dialog does, through `onDone`).
// Owner layer: renderer/pages/analyses. Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import type { FieldDef, Filter, Query } from '../../../../core/analytics/types';
import { Button, DateField, Select } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import type { AnalysisScope } from '../../../../shared/ipc/analysis';
import { useValues } from '../model/useValues';

/** What the value step reads: the office, whether it is «Όλη η Μονάδα», and the question whose days and source it lists. */
export interface FilterEnv {
  scope: AnalysisScope;
  all: boolean;
  q: Query;
}
interface Props {
  m: FilterEnv;
  def: FieldDef;
  onDone: (f: Filter) => void;
}

function YesNo({ def, onDone }: Props) {
  return (
    <div className="an__yesno">
      {[true, false].map((v) => (
        <Button key={String(v)} variant="outline" onClick={() => onDone({ op: 'is', field: def.key, value: v })}>
          {v ? 'Ναι' : 'Όχι'}
        </Button>
      ))}
    </div>
  );
}

function Pick({ m, def, onDone }: Props) {
  const { values, error } = useValues(m.scope, m.q, def.key);
  const [chosen, setChosen] = useState<string[]>([]);
  if (error) return <p className="an__error">{error}</p>;
  if (!values) return <p className="an__note">Φορτώνει…</p>;
  if (!values.length) return <p className="an__note">Δεν υπάρχουν τιμές σε αυτές τις μέρες.</p>;
  const toggle = (v: string) => setChosen((c) => (c.includes(v) ? c.filter((x) => x !== v) : [...c, v]));
  const go = () =>
    onDone(
      chosen.length === 1
        ? { op: 'is', field: def.key, value: chosen[0] }
        : { op: 'oneOf', field: def.key, values: chosen },
    );
  return (
    <>
      <ul className="an__values">
        {values.map((v) => (
          <li key={v.value}>
            <label>
              <input type="checkbox" checked={chosen.includes(v.value)} onChange={() => toggle(v.value)} /> {v.label}
            </label>
          </li>
        ))}
      </ul>
      <Button disabled={chosen.length === 0} why="Διάλεξε μία τιμή τουλάχιστον" onClick={go}>
        Βάλε το φίλτρο
      </Button>
    </>
  );
}

type Op = 'atLeast' | 'atMost' | 'between';
const OP_WORDS: Record<Op, string> = { atLeast: 'τουλάχιστον', atMost: 'το πολύ', between: 'από – ως' };

/** One end of a number or a date. */
function End({
  date,
  value,
  label,
  onChange,
}: {
  date: boolean;
  value: string;
  label: string;
  onChange: (v: string) => void;
}) {
  return date ? (
    <DateField aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />
  ) : (
    <input
      className="ui-input an__num"
      type="number"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function Range({ def, onDone }: Props) {
  const { today } = useStore();
  const date = def.type === 'date';
  const [op, setOp] = useState<Op>('atLeast');
  const [lo, setLo] = useState(date ? today : '');
  const [hi, setHi] = useState(date ? today : '');
  const val = (s: string): number | string | null =>
    date ? s || null : s.trim() !== '' && Number.isFinite(+s) ? +s : null;
  const a = val(lo);
  const b = val(hi);
  const ok = op === 'atMost' ? b !== null : op === 'atLeast' ? a !== null : a !== null && b !== null;
  const go = () => {
    if (op === 'between') onDone({ op, field: def.key, lo: a as number | string, hi: b as number | string });
    else onDone({ op, field: def.key, value: (op === 'atLeast' ? a : b) as number | string });
  };
  return (
    <div className="an__range">
      <Select className="ui-select" aria-label="Πώς" value={op} onChange={(e) => setOp(e.target.value as Op)}>
        {(Object.keys(OP_WORDS) as Op[]).map((o) => (
          <option key={o} value={o}>
            {OP_WORDS[o]}
          </option>
        ))}
      </Select>
      {op !== 'atMost' && <End date={date} value={lo} label={op === 'between' ? 'Από' : 'Τιμή'} onChange={setLo} />}
      {op !== 'atLeast' && <End date={date} value={hi} label={op === 'between' ? 'Ως' : 'Τιμή'} onChange={setHi} />}
      <Button disabled={!ok} why="Γράψε την τιμή" onClick={go}>
        Βάλε το φίλτρο
      </Button>
    </div>
  );
}

/** The value step for the type of `def`. */
export function FilterValue(p: Props) {
  if (p.def.type === 'bool') return <YesNo {...p} />;
  if (p.def.type === 'cat') return <Pick {...p} />;
  return <Range {...p} />;
}
