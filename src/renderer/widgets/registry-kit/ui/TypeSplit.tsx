// The frame of a register «Ανά τύπο»: a list of types at the left, the rows of the chosen type in folding groups at the right,
// and a side panel for the chosen row.
// Purpose: `TypeSplit<R>` draws the three parts from typed props. It draws only the rows of OPEN groups, at most `limit` of each
//   (then a button «Δείξε κι άλλα»), so a register of 500 items stays light on a weak PC.
// Does NOT: know what a row is (the caller gives `renderRow`), count anything, hold a choice (all state is the caller's) or
//   write. The side panel is a node: the caller decides what is in it.
// Owner layer: renderer/widgets/registry-kit. Why: PR 2.33 (Michael Q13 = A) gave «Μητρώο όπλων» this look; PR 2.34 gives
//   «Οχήματα» the same one, so the frame is not tied to weapons.
// Covering test: test/pr233-type-split.test.ts.
import type { ReactNode } from 'react';
import { cx } from '../../../shared/lib/cx';

/** One entry of the list at the left. */
export interface SplitType {
  key: string;
  title: string;
  /** The numbers under the title («270 · χρ. 250 · αχρ. 18»). */
  note: string;
  /** Drawn quieter (a type with no rows). */
  muted?: boolean;
}

/** One folding group at the right. */
export interface SplitGroup<R> {
  key: string;
  title: string;
  /** The numbers after the title («40 θέσεις · 38 χρεωμένα»). */
  note: string;
  rows: R[];
  open: boolean;
  /** How many rows are drawn when the group is open. */
  limit: number;
  /** A node before the title, outside the fold button (a tick box). */
  lead?: ReactNode;
}

/** Props of `TypeSplit`. */
export interface TypeSplitProps<R> {
  /** Name of the list at the left, for screen readers. */
  typesLabel: string;
  types: SplitType[];
  /** The chosen type (`null` = none). */
  typeKey: string | null;
  onType: (key: string) => void;
  /** Above the groups: the title of the chosen type and its tick box. */
  head?: ReactNode;
  /** The column titles, above the first group. */
  columns?: ReactNode;
  groups: SplitGroup<R>[];
  rowKey: (r: R) => string;
  renderRow: (r: R, i: number) => ReactNode;
  onToggle: (key: string) => void;
  onMore: (key: string) => void;
  /** Shown when there are no types (no rows). */
  empty: ReactNode;
  /** The side panel of the chosen row; `null` = none is open. */
  panel?: ReactNode;
}

/** The list at the left. */
function TypeList({
  types,
  typeKey,
  onType,
  label,
}: Pick<TypeSplitProps<unknown>, 'types' | 'typeKey' | 'onType'> & { label: string }) {
  return (
    <ul className="tsplit__types" aria-label={label}>
      {types.map((t) => (
        <li key={t.key}>
          <button
            type="button"
            className={cx('tsplit__type', t.key === typeKey && 'is-on', t.muted && 'is-muted')}
            aria-pressed={t.key === typeKey}
            onClick={() => onType(t.key)}
          >
            <b>{t.title}</b>
            <small>{t.note}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** One group: its head, and its rows when it is open. */
function Group<R>({ g, p }: { g: SplitGroup<R>; p: TypeSplitProps<R> }) {
  const shown = g.open ? g.rows.slice(0, g.limit) : [];
  const left = g.rows.length - shown.length;
  return (
    <section className="tsplit__group">
      <div className="tsplit__ghead">
        {g.lead}
        <button type="button" className="tsplit__fold" aria-expanded={g.open} onClick={() => p.onToggle(g.key)}>
          <span aria-hidden="true">{g.open ? '▾' : '▸'}</span>
          <b>{g.title}</b>
          <small>{g.note}</small>
        </button>
      </div>
      {shown.map((r, i) => (
        <div key={p.rowKey(r)} className="tsplit__row">
          {p.renderRow(r, i)}
        </div>
      ))}
      {g.open && left > 0 && (
        <button type="button" className="tsplit__more" onClick={() => p.onMore(g.key)}>
          Δείξε κι άλλα ({left})
        </button>
      )}
    </section>
  );
}

/** The frame. */
export function TypeSplit<R>(p: TypeSplitProps<R>) {
  if (p.types.length === 0) return <>{p.empty}</>;
  return (
    <div className={cx('tsplit', p.panel && 'tsplit--panel')}>
      <TypeList types={p.types} typeKey={p.typeKey} onType={p.onType} label={p.typesLabel} />
      <div className="tsplit__main">
        {p.head}
        {p.columns}
        {p.groups.map((g) => (
          <Group key={g.key} g={g} p={p} />
        ))}
      </div>
      {p.panel && <div className="tsplit__panel">{p.panel}</div>}
    </div>
  );
}
