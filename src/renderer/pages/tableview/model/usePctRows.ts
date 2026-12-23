// What the percentage rows of a column menu show and do.
//
// Purpose: `pctRows` = the input of `colMenu` for the column and the actions; `otherCols` = the list of «Άλλη στήλη…».
// Does NOT: draw (ui/HeadMenu.tsx) or decide which columns can be a percentage (core/tableview/percent/rules.ts).
// Owner layer: renderer/pages/tableview.
// Why: apart from useHeadMenu.ts, which is long.
// Covering test: test/tableview-percent-screen.test.ts.
import {
  baseCols,
  defaultOf,
  pctOffered,
  rowWhy,
  textsOf,
  totalWhy,
  usedPct,
  type ColText,
  type PctOf,
  type PctShow,
} from '../../../../core/tableview';
import type { AppState } from '../../../../shared/domain';
import type { MenuId, PctMenu } from './headMenu';
import { setPct } from './pctEdit';
import { colShown } from './shownCols';
import type { TableviewModel } from './useTableview';

/** «Άλλη στήλη…» is open for this column, to be shown like this. */
export interface Picking {
  id: string;
  show: PctShow;
}

/** The columns «Άλλη στήλη…» offers. */
export const otherCols = (s: AppState, m: TableviewModel, id: string): ColText[] =>
  baseCols(textsOf(s, m.def), m.def.row, id, m.allOffices, m.def.count).filter((c) => colShown(s.settings, c));

export function pctRows(
  s: AppState,
  m: TableviewModel,
  id: string,
  ask: (p: Picking) => void,
): { menu?: PctMenu; run: Partial<Record<MenuId, () => void>> } {
  const texts = textsOf(s, m.def);
  const t = texts.find((x) => x.id === id);
  if (!pctOffered(t, m.def.row)) return { run: {} };
  const used = usedPct(m.def, texts, m.allOffices).find(([col]) => col === id)?.[1];
  const set = (show: PctShow, of: PctOf) => m.setup.change((d) => setPct(d, id, { show, of }), true);
  const turnOn = (show: PctShow) => () => {
    const of = used?.of ?? defaultOf(m.def, t!);
    if (of) set(show, of);
    else ask({ id, show });
  };
  const base = (of: PctOf) => () => used && set(used.show, of);
  const other = used && typeof used.of === 'object' ? used.of.col : undefined;
  return {
    menu: {
      show: used?.show ?? 'num',
      of: used?.of,
      other: other && texts.find((x) => x.id === other)?.name,
      rowWhy: rowWhy(t!, m.def.row),
      totalWhy: totalWhy(t!, m.def),
    },
    run: {
      'as:num': () => m.setup.change((d) => setPct(d, id, undefined), true),
      'as:pct': turnOn('pct'),
      'as:both': turnOn('both'),
      'of:row': base('row'),
      'of:total': base('total'),
      'of:col': () => ask({ id, show: used?.show ?? 'both' }),
    },
  };
}
