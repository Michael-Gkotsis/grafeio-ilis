// The text of an action in the Ιστορικό: the head, and (when it has «Χωρίς άλλη επιλογή») a button that opens the list.
// Purpose: `FillText`: the head in bold or plain, then «⚠ N χωρίς άλλη επιλογή ▸/▾» and the {@link WarnList}; `compact`
//   (Σήμερα › «Από το προηγούμενο άνοιγμα») shows only the head and the count.
// Does NOT: change what the entry says: an old entry (before main #561) shows its list too, as it is split here.
// Owner layer: renderer/entities/fill-warn. Why: the Ιστορικό and Σήμερα show the same text; one component for both.
// Covering test: test/fill-warn-ui.test.ts.
import { useMemo, useState, type ReactNode } from 'react';
import type { ISODate } from '../../../../core/lib/dates';
import { postsOf } from '../../../../core/duty/posts';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { useStore } from '../../../shared/model';
import { dropWeaponWarns, labelMap, splitFill, warnCount } from '../model/fillWarn';
import { WarnList } from './WarnList';

/** Props of {@link FillText}. */
export interface FillTextProps {
  text: string;
  /** ISODate of the entry: the year of the day headings. */
  day: ISODate;
  /** Head and count only. */
  compact?: boolean;
  /** The head in bold. */
  bold?: boolean;
  /** Drawn right after the head, with its own leading space (the «Αναιρέθηκε» badge of the Ιστορικό). */
  after?: ReactNode;
}

/** The text. All hooks run before the early return (a hook after it broke the end of «Συμπλήρωσε τον μήνα…», React #310). */
export function FillText({ text, day, compact, bold, after }: FillTextProps) {
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  const { weapons } = dutyShows(state.settings);
  const { head, items } = useMemo(() => splitFill(weapons ? text : dropWeaponWarns(text)), [text, weapons]);
  const labels = useMemo(
    () => (items.length ? labelMap(postsOf(state.settings)) : undefined),
    [items.length, state.settings],
  );
  const h = bold ? <b>{head}</b> : head;
  if (!items.length)
    return (
      <>
        {h}
        {after}
      </>
    );
  const label = `⚠ ${warnCount(items)}`;
  if (compact)
    return (
      <>
        {h} <span className="wl-toggle is-static">{label}</span>
      </>
    );
  return (
    <>
      {h}
      {after}
      <div>
        <button type="button" className="wl-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {label + (open ? ' ▾' : ' ▸')}
        </button>
      </div>
      {open && (
        <WarnList
          items={items}
          labelToCode={labels}
          groupByDay={items.some((x) => /^\d{2}\/\d{2}[ :]/.test(x))}
          since={day}
        />
      )}
    </>
  );
}
