// The search and filter bar of the month calendars (PE.2, Michael 15/12).
// Purpose: `FindBar` draws ONE search box, a row of labelled selects, and a chip with «×» for each active filter. The
//   «Ημερολόγιο μήνα», the «Πρόγραμμα αδειών» and «Υπηρεσίες › Μήνας» all use it, so the three bars look the same.
// Does NOT: hold state or filter rows (each page keeps its values in route params and filters in its model).
// Owner layer: renderer/shared/ui. Why: two pages (people, cadre) need the same bar and a page cannot import another page.
// Covering test: test/pe2-cal-find-ui.test.ts.
import type { ReactNode } from 'react';
import { Select } from './Select';
import type { ValueEvent } from './dropdown';

/** One option of a select of the bar: `value` '' is the «all» choice. */
export interface FindOption {
  value: string;
  label: string;
  /** The heading the option sits under; options of one heading follow each other. */
  group?: string;
}

const optionEl = (o: FindOption) => (
  <option key={o.value} value={o.value}>
    {o.label}
  </option>
);

/** The options, with an `<optgroup>` for each run of one heading. */
function optionsOf(options: FindOption[]) {
  const runs = options.reduce<FindOption[][]>((all, o) => {
    const last = all.at(-1);
    if (last && last[0].group === o.group) last.push(o);
    else all.push([o]);
    return all;
  }, []);
  return runs.map((run) =>
    run[0].group === undefined ? (
      run.map(optionEl)
    ) : (
      <optgroup key={run[0].group + run[0].value} label={run[0].group}>
        {run.map(optionEl)}
      </optgroup>
    ),
  );
}

/** One labelled select of the bar. */
export interface FindSelect {
  id: string;
  /** Visible label and accessible name, e.g. «Θάλαμος». */
  label: string;
  value: string;
  options: FindOption[];
  onChange: (value: string) => void;
}

/** One active filter shown as a chip; a press on it clears that filter. */
export interface FindChip {
  key: string;
  text: string;
  onClear: () => void;
}

/** Props of `FindBar`. */
export interface FindBarProps {
  /** Accessible name of the whole bar. */
  label: string;
  q: string;
  onQ: (q: string) => void;
  placeholder: string;
  selects: FindSelect[];
  chips: FindChip[];
  /** More controls at the end of the bar (e.g. «Δείξε»). */
  children?: ReactNode;
}

/** The bar: the search box, the selects, the active-filter chips and `children`. */
export function FindBar({ label, q, onQ, placeholder, selects, chips, children }: FindBarProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a div with role="search", like the other filter bars of the app
    <div className="findbar" role="search" aria-label={label}>
      <input
        type="search"
        className="ui-input findbar__q"
        aria-label="Αναζήτηση"
        placeholder={placeholder}
        value={q}
        onChange={(e) => onQ(e.target.value)}
      />
      {selects.map((s) => (
        <span key={s.id} className="findbar__sel">
          <span className="findbar__label">{s.label}:</span>
          <Select
            className="ui-input"
            aria-label={s.label}
            value={s.value}
            onChange={(e: ValueEvent) => s.onChange(e.target.value)}
          >
            {optionsOf(s.options)}
          </Select>
        </span>
      ))}
      {children}
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          className="ui-chip findbar__chip"
          aria-label={'Βγάλε το φίλτρο ' + c.text}
          data-tip="Βγάλε το φίλτρο"
          onClick={c.onClear}
        >
          {c.text} ×
        </button>
      ))}
    </div>
  );
}
