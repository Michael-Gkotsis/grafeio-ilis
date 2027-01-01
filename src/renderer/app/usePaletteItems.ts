// What the Ctrl+K palette lists for the text typed so far: recent people, commands, people and notes.
// Purpose: `usePaletteItems(query, ctx)` filters {@link paletteActions}, searches people and notes, and returns one
//   flat `items` list in the order the rows are drawn (the arrow keys walk through it).
// Does NOT: draw rows, handle keys or run a command (CommandPalette.tsx).
// Owner layer: renderer/app. Why: the lookup was 12 lines of CommandPalette's body; the draw code is now readable.
// Covering test: test/ux-names.test.ts (search by name), test/notes.test.ts (notes in the palette),
//   test/elegxos-0412-full-b.test.ts (cadre members).
import { useEffect, useMemo, useState } from 'react';
import type { Cadre, Person } from '../../shared/domain';
import type { OwnField } from '../../core/model/ownField';
import { ownHit, ownWords } from '../../core/people/ownSearch';
import { personMap } from '../../shared/rules';
import { noteSearch } from '../../shared/notes';
import { norm, normGreek } from '../../shared/text';
import { weaponKey } from '../../shared/weapons';
import { helpRoute } from '../guideTopic';
import { recentPeople } from '../prefs';
import { searchPeople } from '../entities/person';
import { fnShown } from '../shared/lib/functions';
import { openNotes } from '../shared/lib/openSide';
import { isShown } from '../shared/lib/shown';
import { paletteActions, type PaletteAction, type PaletteContext } from './paletteActions';

type Note = PaletteContext['state']['notes'][number];

/** One selectable row. */
export type PaletteItem =
  | { kind: 'person'; p: Person }
  | { kind: 'action'; a: PaletteAction }
  | { kind: 'cadre'; c: Cadre }
  | { kind: 'note'; x: Note };

/** Most people and notes shown for a query. */
const MAX_PEOPLE = 6;
const MAX_NOTES = 4;
const MAX_CADRE = 4;

/**
 * @param dq - the (deferred) text of the search box
 * @param ctx - navigation, state and dates the commands need
 * @returns the groups and `items`: recent people (only while the box is empty), commands, people, cadre, notes
 */
export function usePaletteItems(dq: string, ctx: PaletteContext) {
  const { state } = ctx;
  const n = norm(dq.trim());
  const jobs = useHelpJobs(dq, ctx);
  const acts = [...paletteActions(ctx).filter((a) => actionMatches(a, n)), ...jobs];
  // P-249 i: a rifle number finds its holder (exact number, only when the text has a digit, so a name never pays for it)
  const soldiers = fnShown(state.settings, 'people');
  const wk = soldiers && fnShown(state.settings, 'weapons') && /\d/.test(n) ? weaponKey(dq) : '';
  const byWeapon = wk.length >= 3 ? state.people.filter((p) => weaponKey(p.weapon) === wk) : [];
  const ppl = n && soldiers
    ? [...byWeapon, ...searchPeople(state.people, dq, state.settings, state.ownFields).filter((p) => !byWeapon.includes(p))].slice(0, MAX_PEOPLE)
    : [];
  // Cadre members by surname, first name or ΑΜ, without accents, like soldiers (full test 4/12: they were never found).
  const cad = n && isShown(state.settings, 'cadre') ? findCadre(state.cadreList, n, state.ownFields).slice(0, MAX_CADRE) : [];
  const notes = n.length > 1 && fnShown(state.settings, 'notes') ? openNotes(state.settings, state.notes || []) : [];
  const nts = notes.filter((x) => !x.done && noteSearch(state, x, dq)).slice(0, MAX_NOTES);
  // With an empty box: the last people you opened come first (prefs.ts keeps 5).
  const pm = personMap(state.people);
  const rec = useMemo(
    () =>
      recentPeople()
        .map((id) => pm.get(id))
        .filter((p): p is Person => !!p && p.active),
    [pm],
  );
  const recent = n || !soldiers ? [] : rec;
  const items: PaletteItem[] = [
    ...recent.map((p): PaletteItem => ({ kind: 'person', p })),
    ...acts.map((a): PaletteItem => ({ kind: 'action', a })),
    ...ppl.map((p): PaletteItem => ({ kind: 'person', p })),
    ...cad.map((c): PaletteItem => ({ kind: 'cadre', c })),
    ...nts.map((x): PaletteItem => ({ kind: 'note', x })),
  ];
  return { recent, acts, ppl, cad, nts, items };
}

/**
 * The rows «Βοήθεια: <job>» of the typed question. The job texts are loaded when the palette opens, so they are not in
 * the first chunk of the app (test/ux-names.test.ts).
 */
function useHelpJobs(dq: string, ctx: PaletteContext): PaletteAction[] {
  const [help, setHelp] = useState<typeof import('../help/palette') | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const loaded = await import('../help/palette');
      if (live) setHelp(loaded);
    })();
    return () => {
      live = false;
    };
  }, []);
  if (!help || !dq.trim()) return [];
  return help
    .helpRows(dq, ctx.state.settings)
    .map((r) => ({ t: r.title, k: '', fn: () => ctx.nav.go('guide', helpRoute({ task: r.id })) }));
}

/**
 * A command matches when every word of the query is in its keywords or its title (P-267 c: «επιστροφη αναρρωτικης»
 * has two words that sit in different places). Before, the whole text had to sit in one of them; that still matches.
 * @param a - the command
 * @param n - the query after `norm` (capitals, no accents), '' = everything
 */
export function actionMatches(a: Pick<PaletteAction, 't' | 'k'>, n: string): boolean {
  if (!n) return true;
  const text = a.k + ' ' + norm(a.t);
  // a long word may also lose its last letter, so a genitive («αναρρωτικης») finds the keyword «ΑΝΑΡΡΩΤΙΚΗ»
  return n.split(/\s+/).every((w) => text.includes(w) || (w.length >= 6 && text.includes(w.slice(0, -1))));
}

/**
 * Active cadre members whose surname, first name, ΑΜ or own fields hold every word of the query; the ones the name
 * alone finds come first.
 * @param list - `state.cadreList`
 * @param n - the query after `norm` (capitals, no accents)
 * @param own - `state.ownFields`
 * @see test/elegxos-0412-full-b.test.ts, test/own-fields-find.test.ts
 */
export function findCadre(list: readonly Cadre[], n: string, own?: readonly OwnField[]): Cadre[] {
  const words = normGreek(n).split(/\s+/);
  const more = ownWords(own, 'c');
  const found = list.flatMap((c) => {
    if (!c.active) return [];
    const name = cadreName(c);
    if (words.every((t) => name.includes(t))) return [{ c, sc: 0 }];
    const rest = more.get('c:' + c.id);
    return rest && words.every((t) => name.includes(t) || rest.includes(t)) ? [{ c, sc: 1 }] : [];
  });
  return found.sort((a, b) => a.sc - b.sc).map((x) => x.c);
}

const cadreName = (c: Cadre): string => normGreek(c.last + ' ' + c.first + ' ' + (c.am || ''));

/** For a cadre member `findCadre` found only because of an own field: «Όνομα: τιμή», else ''. */
export function cadreOwnHit(c: Cadre, n: string, own?: readonly OwnField[]): string {
  const name = cadreName(c);
  const rest = normGreek(n)
    .split(/\s+/)
    .filter((t) => t && !name.includes(t));
  return rest.length ? ownHit(own, 'c:' + c.id, rest) : '';
}
