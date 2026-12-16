// Handler: the kept analyses of «Αναλύσεις» (save, delete, rename, copy).
//
// Purpose: `handleAnalysis` runs `saveAnalysis`, `deleteAnalysis`, `renameAnalysis` and `copyAnalysis`: each one
//   changes `state.analyses` (kv «analyses») and nothing else.
// Does NOT: write Excel (`files: []`), run the question, or check its fields against the sources: the commands also
//   run in the renderer's first chunk, and the engine (`checkQuery`, core/analytics/query.ts) would add ~17 KB gzip
//   to it (measured 15/12). The screen saves only a question that ran; a stored one that is wrong later says so when
//   it runs. Here: the name and the shape of the question (`readSaved`).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: the kv key `analyses` is stored per entry (`KV_ENTRIES` 'ids'), so one undo puts back only the entry changed.
//   A refusal is a thrown Greek error, like the notes commands.
// Covering test: test/analytics-saved.test.ts.
import { nameProblem, readSaved, type SavedAnalysis } from '../../analytics/saved';
import { FROM_ABOVE, NO_NEW_SHARED, sameShared, sharedOf, stampShared } from '../../org/analysesShared';
import type { AppState } from '../../model/state';
import type { CommandOf, Ctx, Result } from '../types';

const quote = (n: string): string => '«' + n + '»';
function checked(a: SavedAnalysis, name: string): SavedAnalysis {
  const bad = nameProblem(name);
  if (bad) throw new Error(bad);
  const clean = readSaved([{ ...a, name: name.trim() }])[0];
  if (!clean) throw new Error('Η ανάλυση δεν έχει σωστή ερώτηση');
  return clean;
}

/**
 * L3.9: the analyses an office above shares replace every entry that came from it (ids `<office>:<id>`); the others stay.
 * Nothing new = a refusal with `NO_NEW_SHARED`, which main keeps quiet.
 */
function takeShared(s: AppState, c: CommandOf<'takeSharedAnalyses'>): Result {
  const list = s.analyses || [];
  const mine = stampShared(c.from.office, c.from.name, readSaved(c.list));
  if (sameShared(sharedOf(list, c.from.office), mine)) throw new Error(NO_NEW_SHARED);
  const kept = list.filter((x) => x.from?.office !== c.from.office);
  return {
    state: { ...s, analyses: [...kept, ...mine] },
    text: 'Αναλύσεις από ' + quote(c.from.name) + ': ' + mine.length,
    files: [],
  };
}

/** Handler of the four analysis commands. */
export function handleAnalysis(
  s: AppState,
  c: CommandOf<'saveAnalysis' | 'deleteAnalysis' | 'renameAnalysis' | 'copyAnalysis' | 'takeSharedAnalyses'>,
  ctx: Ctx,
): Result {
  const list = s.analyses || [];
  const put = (analyses: SavedAnalysis[], text: string): Result => ({
    state: { ...s, analyses },
    text,
    files: [],
  });
  if (c.t === 'takeSharedAnalyses') return takeShared(s, c);
  if (c.t === 'copyAnalysis') {
    const a = checked({ ...c.from, id: 'an' + ctx.newId() }, c.name);
    const { pin: _pin, changed: _changed, from: _from, desk: _desk, ...rest } = a;
    const desk = c.desk && c.desk !== 'main' ? { desk: c.desk } : {};
    return put([...list, { ...rest, ...desk, share: 'mine', made: ctx.today }], 'Αντιγραφή ανάλυσης ' + quote(a.name));
  }
  if (c.t === 'saveAnalysis') {
    if (c.a.from) throw new Error(FROM_ABOVE);
    const a = checked(c.a, c.a.name);
    const old = list.find((x) => x.id === a.id);
    if (!old) return put([...list, { ...a, made: a.made || ctx.today }], 'Αποθήκευση ανάλυσης ' + quote(a.name));
    if (old.from) throw new Error(FROM_ABOVE);
    const { desk: _d, ...mine } = a;
    const next: SavedAnalysis = { ...mine, ...(old.desk && { desk: old.desk }), made: old.made, changed: ctx.today };
    return put(
      list.map((x) => (x === old ? next : x)),
      'Αποθήκευση ανάλυσης ' + quote(a.name),
    );
  }
  const old = list.find((x) => x.id === c.id);
  if (!old) throw new Error('Δεν βρέθηκε η ανάλυση');
  if (old.from) throw new Error(FROM_ABOVE);
  if (c.t === 'deleteAnalysis')
    return put(
      list.filter((x) => x !== old),
      'Διαγραφή ανάλυσης ' + quote(old.name),
    );
  const bad = nameProblem(c.name);
  if (bad) throw new Error(bad);
  const name = c.name.trim();
  return put(
    list.map((x) => (x === old ? { ...old, name, ...(c.share && { share: c.share }), changed: ctx.today } : x)),
    // L3.9: a change of the sharing alone is not called a rename in «Ιστορικό»
    name === old.name && c.share && c.share !== (old.share ?? 'mine')
      ? 'Αλλαγή κοινής χρήσης της ανάλυσης ' + quote(name)
      : 'Μετονομασία ανάλυσης ' + quote(old.name) + ' σε ' + quote(name),
  );
}
