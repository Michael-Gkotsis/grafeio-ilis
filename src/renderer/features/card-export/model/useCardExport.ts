// The state of «Εξαγωγή καρτέλας»: the days, the ticks, the preview and the three exports.
//
// Purpose: `useCardExport` = everything the window draws and does.
// Does NOT: draw (ui/) or hold the rules of the ticks (pick.ts).
// Owner layer: renderer/features/card-export. Why: the private ticks live only in this state; the memory of the PC gets
//   the ordinary ones only, after an export that worked.
// Covering test: test/card-export-ui.test.ts.
import { useMemo, useRef, useState } from 'react';
import { cardMenu, type CardHow, type CardRange, type CardWho, privateNames } from '../../../../core/card';
import { sigsSaved } from '../../../../core/forms/sigs';
import { fileWhere } from '../../../shared/lib/folderTail';
import { usePrefs } from '../../../shared/lib/prefs';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { closedParts, nothingPicked, pickOf, readTicks } from './pick';
import { useCardPreview } from './useCardPreview';

/** «Από – έως» as typed; only a complete one reaches the card. */
function useDays(k: CardWho['k'], today: string) {
  const [kind, setKind] = useState<CardRange['k']>(k === 'p' ? 'all' : 'year');
  const [span, setSpan] = useState({ from: today.slice(0, 4) + '-01-01', to: today });
  const [bad, setBad] = useState(false);
  const range: CardRange = kind === 'span' ? { k: 'span', ...span } : { k: kind };
  const wrong = kind === 'span' && (bad || !span.from || !span.to || span.from > span.to);
  const last = useRef<CardRange>(range);
  if (!wrong) last.current = range;
  return { kind, setKind, span, setSpan, setBad, wrong, range: last.current };
}

export function useCardExport(who: CardWho) {
  const { state, today } = useStore();
  const { prefs, set } = usePrefs();
  const toast = useToast();
  const days = useDays(who.k, today);
  const [ticks, setTicks] = useState(() => readTicks(prefs.cardPick?.[who.k]));
  // always empty when the window opens; never saved
  const [secret, setSecret] = useState<ReadonlySet<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const closed = useMemo(() => closedParts(state.settings, who.k), [state.settings, who.k]);
  const rangeKey = JSON.stringify(days.range);
  const menu = useMemo(() => cardMenu(state, who, days.range, today, closed), [state, who.id, rangeKey, today, closed]);
  const pick = pickOf(menu, ticks, secret, days.range, closed);
  const preview = useCardPreview(who, pick, state, days.wrong);

  const run = async (how: CardHow) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const r = await window.api.cardExport(who, pick, how);
      if (!r) return;
      if (!r.ok) return toast({ tone: 'bad', text: r.error });
      set('cardPick', { ...prefs.cardPick, [who.k]: ticks });
      if (how !== 'print') toast({ text: fileWhere(r.file) });
      if (r.warnings.length) toast({ tone: 'warn', text: r.warnings.join(' · ') });
    } catch (e) {
      toast({ tone: 'bad', text: String(e) });
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return {
    days,
    menu,
    ticks,
    setTicks,
    secret,
    setSecret,
    names: privateNames(menu, pick.private),
    signatures: sigsSaved(state.settings, 'personCard').length,
    preview,
    blocked: days.wrong || nothingPicked(pick),
    busy,
    run,
  };
}
export type CardExportModel = ReturnType<typeof useCardExport>;
