// The tab «Στήλες»: search, «Όλες» / «Φαίνονται», folding sections with a line for each column.
//
// Purpose: `ColsTab`. A closed section draws no lines, so hundreds of columns stay quick.
// Does NOT: change the definition itself (model/edit.ts through model/useSetup.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { useState } from 'react';
import { MAX_COLS } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { colOf, offeredFor } from '../../model/edit';
import { findCols, sectionsOf, shownSections, type ColSection } from '../../model/colList';
import type { TableviewModel } from '../../model/useTableview';
import { ColItems } from './ColLines';
import { OwnSection, useOwnLines } from './OwnSection';
import { useColActions } from './useColActions';

type Chip = 'all' | 'shown' | 'own';

/** The sections that start open: those of the shown columns. */
function useOpen(m: TableviewModel) {
  const { state } = useStore();
  const [open, setOpen] = useState(() => new Set(m.def.cols.map((id) => colOf(state, m.def, id)?.section)));
  const toggle = (name: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(name)) next.add(name);
      return next;
    });
  return { open, toggle };
}

function Section({
  s,
  open,
  onToggle,
  shown,
  children,
}: {
  s: ColSection;
  open: boolean;
  onToggle: () => void;
  shown: number;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="tv__csec">
        <button type="button" className="tv__csec-btn" aria-expanded={open} onClick={onToggle}>
          <span className={'tv__fold' + (open ? ' tv__fold--open' : '')} aria-hidden="true" />
          {s.name}
          <span className="tv__csec-n">
            {shown} από {s.cols.length}
          </span>
        </button>
      </h3>
      {open && <ul className="tv__clist">{children}</ul>}
    </section>
  );
}

function limitNote(n: number): string {
  if (n >= MAX_COLS) return 'Ως ' + MAX_COLS + ' στήλες';
  return n <= 1 ? 'Ο πίνακας θέλει μία στήλη' : '';
}

/** The tab. */
export function ColsTab({ m }: { m: TableviewModel }) {
  const { state } = useStore();
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState<Chip>('all');
  const onlyShown = chip === 'shown';
  const folded = useOpen(m);
  const all = offeredFor(state, m.def, m.allOffices);
  const shown = new Set(m.def.cols);
  const base = chip === 'own' ? [] : onlyShown ? all.filter((c) => shown.has(c.id)) : all;
  const searching = !!query.trim();
  const found = searching ? findCols(base, query) : base;
  const lists = onlyShown ? shownSections(found, m.def.cols) : sectionsOf(found);
  const actions = useColActions(m, query);
  const own = useOwnLines(m);
  const ownShown = own.filter((o) => shown.has(o.col.id));
  const ownBase = onlyShown ? ownShown : own;
  const ownFound = searching ? ownBase.filter((o) => findCols([o.col], query).length) : ownBase;
  const matched = found.length + ownFound.length;
  const note = limitNote(m.def.cols.length);
  const count = all.filter((c) => shown.has(c.id)).length + ownShown.length;
  const chips: [Chip, string, number][] = [
    ['all', 'Όλες', all.length + own.length],
    ['shown', 'Φαίνονται', count],
    ['own', 'Δικές μου', own.length],
  ];
  return (
    <>
      <input
        type="search"
        className="ui-input tv__search"
        placeholder="Βρες στήλη…"
        aria-label="Βρες στήλη"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="tv__chips">
        {chips.map(([id, label, n]) => (
          <button key={id} type="button" className="tv__chip" aria-pressed={chip === id} onClick={() => setChip(id)}>
            {label} <span className="tv__chip-n">{n}</span>
          </button>
        ))}
      </div>
      {note && <p className="tv__note">{note}</p>}
      {searching && matched > 0 && (
        <p className="tv__note">
          {matched} από {base.length + ownBase.length}
        </p>
      )}
      {searching && !matched && <p className="tv__note">Καμία στήλη με «{query.trim()}»</p>}
      {lists.map((s) => (
        <Section
          key={s.name}
          s={s}
          open={searching || onlyShown || folded.open.has(s.name)}
          onToggle={() => folded.toggle(s.name)}
          shown={all.filter((c) => c.section === s.name && shown.has(c.id)).length}
        >
          <ColItems items={s.items} actions={actions} searching={searching} />
        </Section>
      ))}
      {ownFound.length > 0 && <OwnSection m={m} lines={ownFound} actions={actions} />}
    </>
  );
}
