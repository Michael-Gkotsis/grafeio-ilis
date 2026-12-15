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

/** Handler of the four analysis commands. */
export function handleAnalysis(
  s: AppState,
  c: CommandOf<'saveAnalysis' | 'deleteAnalysis' | 'renameAnalysis' | 'copyAnalysis'>,
  ctx: Ctx,
): Result {
  const list = s.analyses || [];
  const put = (analyses: SavedAnalysis[], text: string): Result => ({
    state: { ...s, analyses },
    text,
    files: [],
  });
  if (c.t === 'copyAnalysis') {
    const a = checked({ ...c.from, id: 'an' + ctx.newId() }, c.name);
    const { pin: _pin, changed: _changed, ...rest } = a;
    return put([...list, { ...rest, share: 'mine', made: ctx.today }], 'Αντιγραφή ανάλυσης ' + quote(a.name));
  }
  if (c.t === 'saveAnalysis') {
    const a = checked(c.a, c.a.name);
    const old = list.find((x) => x.id === a.id);
    if (!old) return put([...list, { ...a, made: a.made || ctx.today }], 'Αποθήκευση ανάλυσης ' + quote(a.name));
    const next: SavedAnalysis = { ...a, made: old.made, changed: ctx.today };
    return put(
      list.map((x) => (x === old ? next : x)),
      'Αποθήκευση ανάλυσης ' + quote(a.name),
    );
  }
  const old = list.find((x) => x.id === c.id);
  if (!old) throw new Error('Δεν βρέθηκε η ανάλυση');
  if (c.t === 'deleteAnalysis')
    return put(
      list.filter((x) => x !== old),
      'Διαγραφή ανάλυσης ' + quote(old.name),
    );
  const bad = nameProblem(c.name);
  if (bad) throw new Error(bad);
  const name = c.name.trim();
  return put(
    list.map((x) => (x === old ? { ...old, name, changed: ctx.today } : x)),
    'Μετονομασία ανάλυσης ' + quote(old.name) + ' σε ' + quote(name),
  );
}
