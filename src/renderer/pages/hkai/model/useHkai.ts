// State of the «ΗΚΑΙ» screen: the day, the front/back/summary side and the numbers behind the three views.
// Purpose: `useHkai`, the hooks of `HkaiScreen`, in the order the screen always called them.
// Does NOT: draw anything (ui/) or hold the rules (model/view.ts). It reads no layout: an effect that measures the page
//   in render once cost 1.1 s on this screen, so every hook here is a memo or a state, none reads the DOM.
// Owner layer: renderer/pages/hkai. Why: moved verbatim from screens/other.ts (Phase 6); hook order is unchanged.
// Covering test: test/screens-main.test.ts, test/hkai-view.test.ts.
import { useMemo, useState } from 'react';
import { useHeadPick } from '../../../entities/doc-head';
import { useNav, useStore } from '../../../shared/model';
import { useMedia } from '../../../shared/ui';
import { orderedCadre } from '../../../../shared/cadre';
import { hkaiCounts } from '../../../../shared/rules';
import { withRanksOn } from '../../../../core/people/rankNext';
import { cadreInColumn, cadreTotal, hkaiSources } from './view';

/**
 * Everything the screen reads and calls.
 * @returns the store `state` and `today`, `nav`, `mobile`, the shown `date`, the `side` (`sum` only on a phone), the
 *   header choice `hp`, the
 *   counts `h`, the columns `src`, `cadreOf`, `cadreSeen`, and the cadre total `cadre` (the sheets are the real
 *   preview of the file the export writes, #377: `RealPreview` asks main)
 */
export function useHkai() {
  const { state, today } = useStore();
  const nav = useNav();
  const mobile = useMedia('(max-width: 767px)');
  const date = nav.params.hkaiDate || today;
  // «Επικεφαλίδα:» for the next time only, also in the preview
  const hp = useHeadPick('hkai');
  const [side, setSide] = useState(mobile ? 'sum' : 'front');
  // a planned rank that has started by the day shows as the file of that day writes it
  const view = useMemo(() => withRanksOn(state, date), [state, date]);
  const h = useMemo(() => hkaiCounts(view, date), [view, date]);
  // Soldiers and cadre (the «Στελέχη» tab, in its order) in every column.
  const src = hkaiSources(h, state.settings.lists);
  const cOrd = useMemo(() => new Map(orderedCadre(view.cadreList).map((c, i) => [c.id, i])), [view.cadreList]);
  const cadreOf = (k: string) => cadreInColumn(h, k, cOrd);
  // ▲▼ in the cadre card: the cadre as seen here, in the order of the columns.
  const cadreSeen = [...new Set(src.flatMap(([k]) => cadreOf(k).map((c) => c.id)))];
  const cadre = cadreTotal(view);
  return { state: view, today, nav, mobile, date, side, setSide, hp, h, src, cadreOf, cadreSeen, cadre };
}
