// The panel «Σύγκριση»: what is compared, as chips, and the things to tick.
//
// Purpose: `CompareTab` = the body of the panel.
// Does NOT: change the table itself (model/useCompare.ts) or decide which things there are (model/compare.ts).
// Owner layer: renderer/pages/tableview.
// Why: one kind of thing at a time; nothing changes until the first tick.
// Covering test: test/tableview-compare-screen.test.ts.
import { type CSSProperties, useState } from 'react';
import { cmpMax } from '../../../../../core/tableview';
import { normGreek } from '../../../../../shared/text';
import { Button, DateRangeField } from '../../../../shared/ui';
import {
  fullWords,
  isFull,
  keysOf,
  kindOfDef,
  kindsFor,
  kindLabel,
  menOf,
  openKind,
  periodKey,
  periodName,
  thingsOf,
  type CmpKind,
  type Thing,
} from '../../model/compare';
import { useOfficeWords } from '../../model/officeWords';
import { useCompare } from '../../model/useCompare';
import type { TableviewModel } from '../../model/useTableview';

/** The most soldiers drawn at once; the search finds the rest. */
const MEN_SHOWN = 60;

interface ListProps {
  items: (Thing & { note?: string })[];
  on: string[];
  /** Why the boxes that are not ticked are closed. */
  full?: string;
  toggle: (key: string, on: boolean) => void;
}

function Ticks({ items, on, full, toggle }: ListProps) {
  return (
    <div className="tv__cmp-list">
      {items.map((t) => {
        const checked = on.includes(t.key);
        const off = !checked && full;
        return (
          <label
            key={t.key}
            className={'tv__tick' + (t.depth ? ' tv__tick--under' : '')}
            style={t.depth ? ({ '--tv-depth': t.depth } as CSSProperties) : undefined}
            data-tip={off || undefined}
          >
            <input
              type="checkbox"
              checked={checked}
              disabled={!!off}
              onChange={(e) => toggle(t.key, e.target.checked)}
            />
            <span>{t.label}</span>
            {t.note && <span className="tv__cmp-note">{t.note}</span>}
          </label>
        );
      })}
    </div>
  );
}

function Men({ m, on, full, toggle }: Omit<ListProps, 'items'> & { m: TableviewModel }) {
  const { ctx } = useCompare(m);
  const [query, setQuery] = useState('');
  const men = menOf(ctx.state);
  const words = normGreek(query).split(/\s+/).filter(Boolean);
  const found = men.filter((x) => words.every((w) => normGreek(x.search).includes(w)));
  // the ticked ones stay first, also when the search leaves them out
  const ticked = men.filter((x) => on.includes(x.key));
  const rest = found.filter((x) => !on.includes(x.key));
  const items = [...ticked, ...rest.slice(0, MEN_SHOWN - ticked.length)].map((x) => ({
    key: x.key,
    label: x.rank + ' ' + x.label,
    note: x.room,
  }));
  return (
    <>
      <input
        type="search"
        className="ui-input tv__search"
        aria-label="Αναζήτηση στρατιώτη"
        placeholder="Αναζήτηση…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <Ticks items={items} on={on} full={full} toggle={toggle} />
      {rest.length + ticked.length > items.length && (
        <p className="tv__note">Δείχνονται {items.length}. Γράψε όνομα για να βρεις τους άλλους.</p>
      )}
    </>
  );
}

/** The months by name, the fixed days that are already in, and «Άλλες μέρες…». */
function Periods({ m, on, full, toggle }: Omit<ListProps, 'items'> & { m: TableviewModel }) {
  const { ctx, add } = useCompare(m);
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [error, setError] = useState('');
  const own = on.filter((k) => k.startsWith('r:'));
  const items = [...thingsOf(ctx, 'period'), ...own.map((key) => ({ key, label: periodName(key, ctx.today) }))];
  const put = () => {
    if (!range) return;
    if (range.to < range.from) return setError('Η λήξη είναι πριν από την έναρξη');
    add('period', periodKey({ k: 'range', ...range }));
    setRange(null);
  };
  return (
    <>
      <Ticks items={items} on={on} full={full} toggle={toggle} />
      {range ? (
        <div className="tv__cmp-range">
          <DateRangeField
            from={range.from}
            to={range.to}
            onChange={(from, to) => {
              setError('');
              setRange({ from, to });
            }}
          />
          <Button
            variant="outline"
            aria-disabled={full ? true : undefined}
            data-tip={full}
            onClick={() => full || put()}
          >
            Πρόσθεσε
          </Button>
          {error && (
            <p className="tv__error" role="alert">
              {error}
            </p>
          )}
        </div>
      ) : (
        <button type="button" className="tv__link" onClick={() => setRange({ from: ctx.today, to: ctx.today })}>
          Άλλες μέρες…
        </button>
      )}
    </>
  );
}

/** The body of the panel. */
export function CompareTab({ m }: { m: TableviewModel }) {
  const cmp = useCompare(m);
  const kinds = kindsFor(cmp.ctx);
  const offices = useOfficeWords().Many;
  const compared = kindOfDef(m.def);
  const [picked, setPicked] = useState<CmpKind | null>(null);
  const kind = picked && kinds.includes(picked) ? picked : openKind(m.def, kinds);
  const on = compared === kind ? keysOf(m.def) : [];
  const full = isFull(m.def, kind) ? fullWords(kind, offices) : undefined;
  const toggle = (key: string, tick: boolean) => (tick ? cmp.add(kind, key) : cmp.drop(key));
  const list = () => {
    if (kind === 'person') return <Men m={m} on={on} full={full} toggle={toggle} />;
    if (kind === 'period') return <Periods m={m} on={on} full={full} toggle={toggle} />;
    return <Ticks items={thingsOf(cmp.ctx, kind)} on={on} full={full} toggle={toggle} />;
  };
  return (
    <>
      <h3 className="tv__lbl">Τι συγκρίνεις</h3>
      <fieldset className="tv__chips tv__kinds" aria-label="Τι συγκρίνεις">
        {kinds.map((k) => (
          <button key={k} type="button" className="tv__chip" aria-pressed={k === kind} onClick={() => setPicked(k)}>
            {k === 'office' ? offices : kindLabel(cmp.ctx.state, k)}
          </button>
        ))}
      </fieldset>
      <p className="tv__lbl" role="status">
        {on.length} από {cmpMax(kind === 'person' ? 'person' : 'group')}
      </p>
      {list()}
    </>
  );
}
