// What a column or a row of the unit's template means NOW on the mapping screen: the choice of the user on top of the
// answer of the engine.
//
// Purpose: `colNow`, `rowNow` (state, words and badge of one column / row), the badge tones and the `Step` of the screen.
// Does NOT: change a choice or read a file (the dialog holds the choices; src/main/tplAdapt.ts reads the file).
// Owner layer: renderer/features/tpl-map (pure: no React).
// Why: ported from main (#349–#351, src/renderer/screens/tplMap.ts); the table, the lists and the panels all show the
//   same state, so it is computed in one place.
// Covering test: test/tpl-map-screen.test.ts.
import { choiceText, type Choices, type ColView, type RowView, type Sureness } from '../../../../core/excel-in/tplMap';

/** The steps of the screen; `words` shows only when the numbers are counted from another sheet. */
export type Step = 'cols' | 'rows' | 'words' | 'back' | 'try';

/** A badge: the tone of `Badge` and its label. */
export interface BadgeSpec {
  tone: string;
  label: string;
}
/** The badge of each answer of the engine. */
export const TONE: Record<Sureness, BadgeSpec> = {
  sure: { tone: 'ok', label: 'Σίγουρο' },
  suggest: { tone: 'warn', label: 'Πρόταση' },
  unknown: { tone: 'bad', label: 'Δεν το ξέρω' },
  ignored: { tone: 'outline', label: 'Το αφήνω' },
};
/** The badge of a column, row or word that the user set. */
export const MINE: BadgeSpec = { tone: 'info', label: 'Το όρισες εσύ' };

/** What one column or row means now: its state, what it counts and the badge to show. */
export interface Now {
  state: Sureness | 'mine';
  to: string;
  badge: BadgeSpec;
}
const LEAVE: Now = { state: 'ignored', to: 'Το αφήνω όπως είναι', badge: TONE.ignored };

/** The state of a column: the user's choice wins over the answer of the engine. */
export function colNow(v: ColView, ch: Choices): Now {
  const c = ch.cols[v.c];
  if (c)
    return c.k === 'ignore' ? LEAVE : { state: 'mine', to: choiceText(c, c.k === 'post' ? c.posts : []), badge: MINE };
  if (v.state === 'suggest') return { state: 'suggest', to: v.suggestText, badge: TONE.suggest };
  return { state: v.state, to: v.to, badge: TONE[v.state] };
}

/** The state of a row; `label` turns a ΗΚΑΙ row key into the words of the screen. */
export function rowNow(v: RowView, ch: Choices, label: (k: string) => string): Now {
  const c = ch.rows[v.r];
  if (c) return c.k === 'ignore' ? LEAVE : { state: 'mine', to: label(c.key), badge: MINE };
  if (v.state === 'suggest') return { state: 'suggest', to: v.suggestText, badge: TONE.suggest };
  return { state: v.state, to: v.to, badge: TONE[v.state] };
}
