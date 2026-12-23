// Handler: the saved views of the page «Αναλύσεις» (save, rename, delete, copy, take from the office above).
//
// Purpose: `handleView` changes `state.tableViews` (kv «tableViews») and nothing else; one undo each.
// Does NOT: write Excel (`files: []`), check the columns of a table (the catalogue is not imported: it would grow the
//   first chunk of the renderer) or decide which desk may change a view (main/app/deskGuard.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: the kv key is stored per entry (`KV_ENTRIES` 'ids'), so one undo puts back only the view changed.
// Covering test: test/tableview-views.test.ts.
import { FROM_ABOVE, NO_NEW_VIEWS, sameShared, sharedOf, stampShared } from '../../org/viewsShared';
import type { AppState } from '../../model/state';
import { staysHome } from '../../tableview/compare';
import { readViews, viewCountProblem, viewDef, viewNameProblem, type SavedView } from '../../tableview/savedView';
import type { CommandOf, Ctx, Result } from '../types';

const quote = (n: string): string => '«' + n + '»';
const deskOf = (v: { desk?: string }): string => v.desk || 'main';

const done = (s: AppState, tableViews: SavedView[], text: string): Result => ({
  state: { ...s, tableViews },
  text,
  files: [],
});

function ownView(list: SavedView[], id: string): SavedView {
  const old = list.find((v) => v.id === id);
  if (!old) throw new Error('Δεν βρέθηκε η προβολή');
  if (old.from) throw new Error(FROM_ABOVE);
  return old;
}

/** Throws the reason when the name or the number of views does not allow a view of `desk`. */
function check(list: SavedView[], name: string, desk: string, selfId?: string): string {
  const bad = viewNameProblem(name, list, desk, selfId) || (selfId ? '' : viewCountProblem(list, desk));
  if (bad) throw new Error(bad);
  return name.trim();
}

/** A table that names soldiers (compared or picked in a filter) is never shared. */
function checkShare(view: Pick<SavedView, 'def' | 'share'>): void {
  const def = view.share === 'mine' ? null : viewDef(view);
  const why = def && staysHome(def);
  if (why) throw new Error(why);
}

/** A new view goes to the end; an own one with the same id is written over (it stays on its desk). */
function save(s: AppState, list: SavedView[], view: SavedView, ctx: Ctx): Result {
  if (view.from) throw new Error(FROM_ABOVE);
  const clean = readViews([view])[0];
  if (!clean || !viewDef(clean)) throw new Error('Ο πίνακας της προβολής δεν διαβάζεται');
  const old = list.find((v) => v.id === clean.id);
  if (old?.from) throw new Error(FROM_ABOVE);
  checkShare(clean);
  const desk = deskOf(old ?? clean);
  const name = check(list, clean.name, desk, old?.id);
  const { desk: _d, every: _e, ...rest } = clean;
  const next: SavedView = {
    ...old,
    ...rest,
    name,
    at: ctx.today,
    ...(desk !== 'main' && { desk }),
    ...(clean.every && { every: clean.every }),
  };
  if (!clean.every) delete next.every;
  if (!clean.look) delete next.look;
  const text = 'Αποθήκευση προβολής ' + quote(name);
  return done(s, old ? list.map((v) => (v === old ? next : v)) : [...list, next], text);
}

function rename(s: AppState, list: SavedView[], c: CommandOf<'renameView'>, ctx: Ctx): Result {
  const old = ownView(list, c.id);
  const name = check(list, c.name, deskOf(old), old.id);
  const next = { ...old, name, ...(c.share && { share: c.share }), at: ctx.today };
  checkShare(next);
  // a change of the sharing alone is not called a rename in «Ιστορικό»
  const text =
    name === old.name && c.share && c.share !== old.share
      ? 'Αλλαγή κοινής χρήσης της προβολής ' + quote(name)
      : 'Μετονομασία προβολής ' + quote(old.name) + ' σε ' + quote(name);
  return done(
    s,
    list.map((v) => (v === old ? next : v)),
    text,
  );
}

function copy(s: AppState, list: SavedView[], c: CommandOf<'copyView'>, ctx: Ctx): Result {
  const from = list.find((v) => v.id === c.id);
  if (!from) throw new Error('Δεν βρέθηκε η προβολή');
  const desk = c.desk || 'main';
  const name = check(list, c.name, desk);
  const { from: _from, desk: _desk, ...rest } = from;
  const next: SavedView = {
    ...rest,
    id: 'v' + ctx.newId(),
    name,
    at: ctx.today,
    share: 'mine',
    ...(desk !== 'main' && { desk }),
  };
  return done(s, [...list, next], 'Αντιγραφή προβολής ' + quote(name));
}

/**
 * The views an office above shares replace every view that came from it (ids `<office>:<id>`); the others stay.
 * Nothing new = a refusal with `NO_NEW_VIEWS`, which main keeps quiet.
 */
function takeShared(s: AppState, list: SavedView[], c: CommandOf<'takeSharedViews'>): Result {
  const mine = stampShared(c.from.office, c.from.name, readViews(c.list));
  if (sameShared(sharedOf(list, c.from.office), mine)) throw new Error(NO_NEW_VIEWS);
  const kept = list.filter((v) => v.from?.office !== c.from.office);
  return done(s, [...kept, ...mine], 'Προβολές από ' + quote(c.from.name) + ': ' + mine.length);
}

/** Handler of the five view commands. */
export function handleView(
  s: AppState,
  c: CommandOf<'saveView' | 'renameView' | 'deleteView' | 'copyView' | 'takeSharedViews'>,
  ctx: Ctx,
): Result {
  const list = s.tableViews || [];
  if (c.t === 'saveView') return save(s, list, c.view, ctx);
  if (c.t === 'renameView') return rename(s, list, c, ctx);
  if (c.t === 'copyView') return copy(s, list, c, ctx);
  if (c.t === 'takeSharedViews') return takeShared(s, list, c);
  const old = ownView(list, c.id);
  return done(
    s,
    list.filter((v) => v !== old),
    'Διαγραφή προβολής ' + quote(old.name),
  );
}
