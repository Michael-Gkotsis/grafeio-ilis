// Handler: «Δικά μου πεδία» (L3.8): `saveOwnField` and `setOwnVals`.
//
// Purpose: each command changes `state.ownFields` (kv «ownFields») and nothing else; one command = one undo.
// Does NOT: check which desk owns a field (main's desk guard judges the result, `ownFieldRefusal`), delete values (a field
//   is only hidden) or write a paper (a form that names `of:<id>` reads the field).
// Owner layer: core/commands (pure: no fs, no Electron, no React). A refusal is a thrown Greek error.
// Covering test: test/levels-own-fields.test.ts.
import type { OwnField } from '../../model/ownField';
import type { AppState } from '../../model/state';
import { OWN_MAX, fieldProblem, setVal, storedVal, valueProblem } from '../../people/ownFields';
import type { CommandOf, Ctx, Result } from '../types';

const quote = (n: string): string => '«' + n + '»';

function save(s: AppState, c: CommandOf<'saveOwnField'>, ctx: Ctx): Result {
  const list = s.ownFields || [];
  const d = c.field;
  const old = d.id ? list.find((f) => f.id === d.id) : undefined;
  if (d.id && !old) throw new Error('Το πεδίο δεν υπάρχει');
  if (!old && list.length >= OWN_MAX.fields) throw new Error(`Έως ${OWN_MAX.fields} δικά μου πεδία`);
  const name = d.name.trim();
  if (old && old.kind !== d.kind && Object.keys(old.vals).length)
    throw new Error('Το είδος δεν αλλάζει όταν το πεδίο έχει ήδη τιμές. Κρύψ’ το και φτιάξε νέο.');
  const next: OwnField = {
    id: old ? old.id : 'f' + ctx.newId(),
    desk: old ? old.desk : d.desk,
    name,
    kind: d.kind,
    who: d.who,
    vals: old ? old.vals : {},
  };
  if (d.kind === 'list') next.items = (d.items || []).map((i) => i.trim()).filter(Boolean);
  if (d.hidden) next.hidden = true;
  const bad = fieldProblem(next, list);
  if (bad) throw new Error(bad);
  const ownFields = old ? list.map((f) => (f === old ? next : f)) : [...list, next];
  const what = !old ? 'νέο' : d.hidden && !old.hidden ? 'κρύφτηκε' : !d.hidden && old.hidden ? 'επανήλθε' : 'άλλαξε';
  return { state: { ...s, ownFields }, text: `Δικό μου πεδίο ${quote(name)}: ${what}`, files: [] };
}

function setVals(s: AppState, c: CommandOf<'setOwnVals'>): Result {
  if (!/^[pc]:.+$/.test(c.who)) throw new Error('Το άτομο δεν είναι σωστό');
  const list = s.ownFields || [];
  const ids = Object.keys(c.vals);
  const fields = ids.map((id) => {
    const f = list.find((x) => x.id === id);
    if (!f || f.hidden) throw new Error('Το πεδίο δεν υπάρχει');
    if (f.who !== 'pc' && f.who !== c.who[0]) throw new Error(`Το πεδίο ${quote(f.name)} δεν είναι γι’ αυτό το άτομο`);
    return f;
  });
  const changed = new Map<string, OwnField>(
    fields.flatMap((f): [string, OwnField][] => {
      const raw = c.vals[f.id];
      const v = raw === null || raw === undefined ? '' : storedVal(f, raw);
      if (v) {
        const bad = valueProblem(f, v);
        if (bad) throw new Error(`${quote(f.name)}: ${bad}`);
      }
      return (f.vals[c.who] || '') !== v ? [[f.id, setVal(f, c.who, v)]] : [];
    }),
  );
  if (!changed.size) return { state: s, text: '', files: [] };
  const ownFields = list.map((f) => changed.get(f.id) || f);
  const names = [...changed.values()].map((f) => quote(f.name)).join(', ');
  return { state: { ...s, ownFields }, text: `Δικά μου πεδία: ${names}`, files: [] };
}

/** Handler of `saveOwnField` and `setOwnVals`. */
export function handleOwnField(s: AppState, c: CommandOf<'saveOwnField' | 'setOwnVals'>, ctx: Ctx): Result {
  return c.t === 'saveOwnField' ? save(s, c, ctx) : setVals(s, c);
}
