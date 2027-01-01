// The tab «Τι»: search, «+ Δικός μου υπολογισμός», «Στον πίνακα» and folding groups with a line for each datum.
//
// Purpose: `ColsTab`. A closed section draws no lines, so hundreds of columns stay quick.
// Does NOT: change the definition itself (model/edit.ts through model/useSetup.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { useState } from 'react';
import { MAX_COLS } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { Button } from '../../../../shared/ui';
import { eachWord } from '../../model/barWords';
import { colOf, offeredFor } from '../../model/edit';
import { findCols, sectionsOf, shownSections, type ColSection } from '../../model/colList';
import type { Hand } from '../../model/hand';
import { useOfficeWords } from '../../model/officeWords';
import { ColItems } from './ColLines';
import { CountLine } from './CountLine';
import { OwnSection, useOwnLines } from './OwnSection';
import { useColActions } from './useColActions';

/** The guide opens on this section, when the table can have it (@decision Michael). */
const GUIDE_OPEN = 'Καταστάσεις';

/** The sections that start open: those of the shown columns; in the guide «Καταστάσεις» alone. */
function useOpen(hand: Hand) {
  const { state } = useStore();
  const [open, setOpen] = useState(() =>
    hand.guide && offeredFor(state, hand.def, hand.allOffices).some((c) => c.section === GUIDE_OPEN)
      ? new Set<string | undefined>([GUIDE_OPEN])
      : new Set(hand.def.cols.map((id) => colOf(state, hand.def, id)?.section)),
  );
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
          <span className="tv__csec-n">{shown ? shown + ' από ' + s.cols.length : s.cols.length}</span>
        </button>
      </h3>
      {open && <ul className="tv__clist">{children}</ul>}
    </section>
  );
}

/** The question of the tab: «Τι θέλεις να βλέπεις για κάθε λόχο;». */
function Question({ hand }: { hand: Hand }) {
  const { state } = useStore();
  const words = useOfficeWords();
  const office = hand.allOffices ? words.acc : 'γραφείο';
  return (
    <h3 className="tv__ask" tabIndex={-1}>
      {'Τι θέλεις να βλέπεις για κάθε ' + eachWord(hand.def, office, state) + ';'}
    </h3>
  );
}

/** Props of `ColsTab`. */
export interface ColsTabProps {
  hand: Hand;
  /** Opens the calculation: a new one with no id. */
  onOwn: (id?: string) => void;
}

/** The tab. */
export function ColsTab({ hand, onOwn }: ColsTabProps) {
  const { state } = useStore();
  const [query, setQuery] = useState('');
  const [onlyShown, setOnlyShown] = useState(false);
  const folded = useOpen(hand);
  const all = offeredFor(state, hand.def, hand.allOffices);
  const shown = new Set(hand.def.cols);
  const base = onlyShown ? all.filter((c) => shown.has(c.id)) : all;
  const searching = !!query.trim();
  const found = searching ? findCols(base, query) : base;
  const lists = onlyShown ? shownSections(found, hand.def.cols) : sectionsOf(found);
  const actions = useColActions(hand, query, onlyShown);
  const own = useOwnLines(hand);
  const ownShown = own.filter((o) => shown.has(o.col.id));
  const ownBase = onlyShown ? ownShown : own;
  const ownFound = searching ? ownBase.filter((o) => findCols([o.col], query).length) : ownBase;
  const matched = found.length + ownFound.length;
  const count = all.filter((c) => shown.has(c.id)).length + ownShown.length;
  return (
    <>
      <Question hand={hand} />
      <CountLine hand={hand} />
      <input
        type="search"
        className="ui-input tv__search"
        placeholder="Βρες…"
        aria-label="Βρες στήλη"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <Button variant="outline" className="tv__ownnew" onClick={() => onOwn()}>
        + Δικός μου υπολογισμός
      </Button>
      <div className="tv__chips">
        <button type="button" className="tv__chip" aria-pressed={onlyShown} onClick={() => setOnlyShown(!onlyShown)}>
          Στον πίνακα <span className="tv__chip-n">{count}</span>
        </button>
      </div>
      {hand.def.cols.length >= MAX_COLS && <p className="tv__note tv__limit">Ως {MAX_COLS} στήλες</p>}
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
      {ownFound.length > 0 && <OwnSection hand={hand} lines={ownFound} actions={actions} onEdit={onOwn} />}
    </>
  );
}
