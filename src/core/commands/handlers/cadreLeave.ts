// Handlers: cadre leave grants and the leave plan («Δεν θέλει υπηρεσία», clearing statuses).
//
// Purpose: the handlers of `saveCadreGrant`, `deleteCadreGrant`, `setCadreNoDuty`, `deleteCadreNoDuty` and
//   `clearCadrePlan`.
// Does NOT: write statuses one by one (`addCadreAbs` in cadre.ts does) or compute balances (core/cadre/balance.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/cadre and core/model.
// Why: ported from main (#341, #342, 17/11). «Δεν θέλει υπηρεσία» is not a status, so it never touches the ΗΚΑΙ.
// Covering tests: test/cadre-balance.test.ts, test/cadre-plan.test.ts.
import { HK } from '../../model/unit';
import type { AppState } from '../../model/state';
import type { CadreGrant } from '../../model/cadreRecord';
import { rankTxt } from '../../people/ranks';
import { clearRange, setNoDuty } from '../../cadre/plan';
import type { CommandOf, Ctx, Result } from '../types';
import { range } from '../statusText';

const memberOf = (s: AppState, id: string) => {
  const x = s.cadreList.find((y) => y.id === id);
  if (!x) throw new Error('Δεν βρέθηκε το στέλεχος');
  return x;
};
const who = (x: { last: string } & Parameters<typeof rankTxt>[0]) => 'Στέλεχος: ' + rankTxt(x) + ' ' + x.last;
const orWho = (s: AppState, cid: string) => {
  const x = s.cadreList.find((y) => y.id === cid);
  return x ? ': ' + rankTxt(x) + ' ' + x.last : '';
};

/** Handler of the command `saveCadreGrant`: extra days, balance from last year or the opening exemptions. */
export function handleSaveCadreGrant(s: AppState, c: CommandOf<'saveCadreGrant'>, ctx: Ctx): Result {
  const x = memberOf(s, c.grant.cid);
  const g = c.grant;
  const days = Math.round(+g.days * 100) / 100;
  // 0 days from last year is an answer: it stops the count of the app (core/cadre/leaveCarry.ts, Michael 25/12)
  if (!Number.isFinite(days) || (days === 0 && g.kind !== 'carry')) throw new Error('Γράψε πόσες μέρες (όχι 0)');
  if (!Number.isInteger(g.year) || g.year < 2000 || g.year > 2100) throw new Error('Δεν είναι σωστή η χρονιά');
  if (g.kind !== 'start' && g.quota === 'apal') throw new Error('Οι απαλλαγές έχουν μόνο «Αρχικό υπόλοιπο»');
  const old = g.id ? (s.cadreGrants || []).find((y) => y.id === g.id) : undefined;
  if (g.id && !old) throw new Error('Δεν βρέθηκε η εγγραφή');
  const grant: CadreGrant = { ...g, days, id: old?.id || 'g' + ctx.newId() };
  if (!grant.note?.trim()) delete grant.note;
  else grant.note = grant.note.trim();
  const list = s.cadreGrants || [];
  const what =
    g.kind === 'start' ? 'αρχικό υπόλοιπο απαλλαγών' : g.kind === 'carry' ? 'υπόλοιπο από πέρσι' : 'έξτρα άδεια';
  return {
    state: { ...s, cadreGrants: old ? list.map((y) => (y === old ? grant : y)) : [...list, grant] },
    text: who(x) + ', ' + what + ' ' + days + (g.kind === 'start' ? '' : ' μέρες') + ' (' + g.year + ')',
    files: [],
  };
}

/** Handler of the command `deleteCadreGrant`. */
export function handleDeleteCadreGrant(s: AppState, c: CommandOf<'deleteCadreGrant'>): Result {
  const g = (s.cadreGrants || []).find((y) => y.id === c.id);
  if (!g) throw new Error('Δεν βρέθηκε η εγγραφή');
  return {
    state: { ...s, cadreGrants: (s.cadreGrants || []).filter((y) => y !== g) },
    text: 'Διαγράφηκε εγγραφή άδειας/απαλλαγών' + orWho(s, g.cid),
    files: [],
  };
}

/** Handler of the command `setCadreNoDuty`: days when the member asks not to be put on duty. */
export function handleSetCadreNoDuty(s: AppState, c: CommandOf<'setCadreNoDuty'>, ctx: Ctx): Result {
  const x = memberOf(s, c.cid);
  if (c.to < c.from) throw new Error('Το «έως» είναι πριν από το «από»');
  return {
    state: { ...s, cadreNoDuty: setNoDuty(s.cadreNoDuty || [], x.id, c.from, c.to, c.note, () => 'n' + ctx.newId()) },
    text: who(x) + ', δεν θέλει υπηρεσία ' + range(c.from, c.to),
    files: [],
  };
}

/** Handler of the command `deleteCadreNoDuty`. */
export function handleDeleteCadreNoDuty(s: AppState, c: CommandOf<'deleteCadreNoDuty'>): Result {
  const g = (s.cadreNoDuty || []).find((y) => y.id === c.id);
  if (!g) throw new Error('Δεν βρέθηκε η εγγραφή');
  return {
    state: { ...s, cadreNoDuty: (s.cadreNoDuty || []).filter((y) => y !== g) },
    text: 'Διαγράφηκε «δεν θέλει υπηρεσία»' + orWho(s, g.cid),
    files: [],
  };
}

/** Handler of the command `clearCadrePlan`: clears the statuses and «δεν θέλει υπηρεσία» of a member in a range. */
export function handleClearCadrePlan(s: AppState, c: CommandOf<'clearCadrePlan'>, ctx: Ctx): Result {
  const x = memberOf(s, c.cid);
  if (c.to < c.from) throw new Error('Το «έως» είναι πριν από το «από»');
  const r = clearRange(s, x.id, c.from, c.to, () => 'a' + ctx.newId());
  if (!r.changedAbs && !r.changedNoDuty) throw new Error('Δεν υπάρχει κατάσταση σε αυτές τις μέρες');
  return {
    state: {
      ...s,
      ...(r.changedAbs ? { cadreAbs: r.cadreAbs } : {}),
      ...(r.changedNoDuty ? { cadreNoDuty: r.cadreNoDuty } : {}),
    },
    text: who(x) + ', σβήστηκαν οι καταστάσεις ' + range(c.from, c.to),
    files: r.changedAbs ? [HK()] : [],
  };
}
