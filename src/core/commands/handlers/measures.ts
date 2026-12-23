// Handlers: «Ευεργετικά Μέτρα» (PA.4): the own measures of the unit and the measures of a cadre member.
//
// Purpose: `handleSaveMeasure` (add, change, hide an own measure in `settings.measures`) and `handleSetMemberMeasure` (give,
//   change or end a measure of one member).
// Does NOT: stop anyone from a duty (core/cadre/measures.ts) or touch a paper. A built-in measure writes only the fields the
//   dialog «Στοιχεία υπηρεσιών» already writes (`none`, `only`, `no24`, `noDow`); nothing is moved or rewritten.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/cadre and core/model.
// Why: Michael 15/12 (PA.4). One command = one undo; the stored shapes are only additive.
// Covering test: test/pa4-measures-core.test.ts.
import { dmy } from '../../lib/dates';
import { normGreek } from '../../lib/text';
import { BUILTIN_MEASURES, builtinOf, measureItems } from '../../cadre/measureList';
import { MEASURE_NAME_MAX, MEASURE_WARN_MAX, cleanStops, okDay, readMeasures } from '../../cadre/measureRead';
import { allMeasures, isReadyId, PRIVATE_MEASURE, READY_MEASURES } from '../../cadre/readyMeasures';
import { cleanPerson, dutyCfgOf, newDutyId, personOf, serviceOf } from '../../cadre/dutyCfg';
import { readCadreWho } from '../../cadre/cadreWhoRules';
import type { CadreDutyPerson } from '../../model/cadreRecord';
import type { Measure } from '../../model/measures';
import type { AppState } from '../../model/state';
import { rankTxt } from '../../people/ranks';
import type { CommandOf, Ctx, Result } from '../types';

const memberOf = (s: AppState, id: string) => {
  const x = s.cadreList.find((y) => y.id === id);
  if (!x) throw new Error('Δεν βρέθηκε το στέλεχος');
  return x;
};

/** Handler of the command `saveMeasure`: a new own measure (no id), a change (its id), or hide / show (`hidden`). */
export function handleSaveMeasure(s: AppState, c: CommandOf<'saveMeasure'>, ctx: Ctx): Result {
  const own = readMeasures(s.settings.measures);
  const name = String(c.measure.name ?? '').trim();
  if (!name) throw new Error('Γράψε το όνομα του μέτρου');
  if (name.length > MEASURE_NAME_MAX) throw new Error('Το όνομα είναι πολύ μεγάλο');
  const all = allMeasures(s.settings.measures);
  const old = c.measure.id ? all.find((m) => m.id === c.measure.id) : undefined;
  const key = normGreek(name);
  // a name the measure already has is never refused (an own measure may have the name of a ready one from before)
  if (
    (!old || normGreek(old.name) !== key) &&
    (BUILTIN_MEASURES.some((b) => normGreek(b.name) === key) ||
      [...READY_MEASURES, ...own].some((m) => m.id !== c.measure.id && normGreek(m.name) === key))
  )
    throw new Error('Υπάρχει ήδη μέτρο με αυτό το όνομα');
  const stops = cleanStops(c.measure.stops);
  if (!stops) throw new Error('Διάλεξε τι σταματά το μέτρο');
  const len = c.measure.length;
  if (len.t === 'months' && !(Number.isInteger(len.n) && len.n >= 1 && len.n <= 60))
    throw new Error('Λάθος αριθμός μηνών');
  if (
    c.measure.warn !== undefined &&
    !(Number.isFinite(c.measure.warn) && c.measure.warn >= 0 && c.measure.warn <= MEASURE_WARN_MAX)
  )
    throw new Error('Λάθος αριθμός ημερών ειδοποίησης');
  if (c.measure.id && !old) throw new Error('Δεν βρέθηκε το μέτρο');
  const used = [...new Set([...own.map((m) => m.id), ...(s.settings.measures || []).map((m) => String(m?.id))])];
  const id = old?.id ?? newDutyId(used, 'm');
  if (c.measure.hidden && !old?.hidden) {
    const live =
      measureItems(s, ctx.today)
        .find((i) => i.id === id)
        ?.members.filter((m) => m.state !== 'ended').length ?? 0;
    if (live) throw new Error('Το μέτρο το έχουν ακόμα ' + live + ' στελέχη: βγάλ’ το πρώτα από αυτούς');
  }
  const next: Measure = {
    id,
    name,
    stops,
    length: len.t === 'months' ? { t: 'months', n: len.n } : { t: len.t === 'until' ? 'until' : 'none' },
    ...(c.measure.warn !== undefined ? { warn: Math.round(c.measure.warn) } : {}),
    ...(c.measure.ask ? { ask: true as const } : {}),
    ...(c.measure.hidden ? { hidden: true as const } : {}),
  };
  // a ready measure is stored the first time the user changes it, with the same id
  const measures = own.some((m) => m.id === id) ? own.map((m) => (m.id === id ? next : m)) : [...own, next];
  const what = !old
    ? 'νέο μέτρο'
    : next.hidden && !old.hidden
      ? 'απόκρυψη'
      : !next.hidden && old.hidden
        ? 'εμφάνιση'
        : 'αλλαγή';
  return {
    state: { ...s, settings: { ...s.settings, measures } },
    text: 'Ευεργετικά μέτρα: ' + what + (isReadyId(id) ? '' : ' «' + name + '»'),
    files: [],
  };
}

/** The new options of a member after a built-in measure was given or taken. The same fields «Στοιχεία υπηρεσιών» writes. */
function builtinPerson(p: CadreDutyPerson, c: CommandOf<'setMemberMeasure'>): CadreDutyPerson {
  const next: CadreDutyPerson = { ...p };
  const until = c.to ? { until: c.to } : {};
  delete next[c.mid.slice(2) as 'none' | 'only' | 'no24' | 'noDow'];
  if (!c.on) return next;
  if (c.mid === 'b:none') next.none = until;
  else if (c.mid === 'b:only') {
    if (!c.services?.length) throw new Error('Διάλεξε τουλάχιστον μία υπηρεσία');
    next.only = { services: [...c.services], ...until };
  } else if (c.mid === 'b:no24') next.no24 = { ...until, ...(c.why?.trim() ? { why: c.why.trim() } : {}) };
  else {
    if (!c.days?.length) throw new Error('Διάλεξε τουλάχιστον μία μέρα');
    next.noDow = [...c.days];
  }
  return next;
}

/** Handler of the command `setMemberMeasure`: give, change or take a measure of one member. */
export function handleSetMemberMeasure(s: AppState, c: CommandOf<'setMemberMeasure'>, ctx: Ctx): Result {
  const x = memberOf(s, c.cid);
  if (c.to !== undefined && !okDay(c.to)) throw new Error('Λάθος ημερομηνία λήξης');
  const p = personOf(s, x.id);
  const who = rankTxt(x) + ' ' + x.last;
  let person: CadreDutyPerson;
  let name: string;
  if (builtinOf(c.mid)) {
    name = builtinOf(c.mid)?.name ?? c.mid;
    person = builtinPerson(p, c);
  } else {
    const m = allMeasures(s.settings.measures).find((y) => y.id === c.mid);
    if (!m) throw new Error('Δεν βρέθηκε το μέτρο');
    name = m.name;
    const rest = (p.measures || []).filter((y) => y?.mid !== c.mid);
    if (c.on) {
      const from = c.from ?? ctx.today;
      const why = c.why?.trim() || '';
      if (!okDay(from)) throw new Error('Λάθος ημερομηνία έναρξης');
      if (c.to && c.to < from) throw new Error('Η λήξη είναι πριν την έναρξη');
      if (m.length.t === 'until' && !c.to) throw new Error('Γράψε μέχρι πότε ισχύει');
      if (m.ask && !why) throw new Error('Γράψε την αιτία');
      const partner = m.stops.pairNight ? c.with || '' : '';
      if (m.stops.pairNight && (partner === x.id || !s.cadreList.some((y) => y.id === partner)))
        throw new Error('Διάλεξε τον/τη σύζυγο');
      rest.push({
        mid: m.id,
        from,
        ...(c.to ? { to: c.to } : {}),
        ...(why ? { why } : {}),
        ...(partner ? { with: partner } : {}),
      });
    }
    person = { ...p, ...(rest.length ? { measures: rest } : {}) };
    if (!rest.length) delete person.measures;
  }
  const cleaned = cleanPerson(person);
  const others = { ...(s.cadreDutyOf || {}) };
  if (cleaned) others[x.id] = cleaned;
  else delete others[x.id];
  const said = isReadyId(c.mid)
    ? PRIVATE_MEASURE + ': ' + who + (c.on ? '' : ': τελείωσε')
    : 'Ευεργετικά μέτρα: ' + who + ', «' + name + '»' + (c.on ? (c.to ? ' ως ' + dmy(c.to) : '') : ': τελείωσε');
  return { state: { ...s, cadreDutyOf: others }, text: said, files: [] };
}

/** Handler of the command `setCadreSkip`: member `cid` does not do (`on`) or does again service `svc`. One undo. */
export function handleSetCadreSkip(s: AppState, c: CommandOf<'setCadreSkip'>, _ctx: Ctx): Result {
  const x = memberOf(s, c.cid);
  const found = serviceOf(dutyCfgOf(s.settings), c.svc);
  if (!found) throw new Error('Δεν βρέθηκε η υπηρεσία');
  const p = personOf(s, x.id);
  const rest = (p.skip || []).filter((id) => id !== c.svc);
  const cleaned = cleanPerson({ ...p, skip: c.on ? [...rest, c.svc] : rest }); // an empty list is dropped
  const others = { ...(s.cadreDutyOf || {}) };
  if (cleaned) others[x.id] = cleaned;
  else delete others[x.id];
  return {
    state: { ...s, cadreDutyOf: others },
    text: 'Ποιος κάνει τι: ' + rankTxt(x) + ' ' + x.last + ', ' + found.svc.short + ': ' + (c.on ? 'Όχι' : 'Ναι'),
    files: [],
  };
}

/** Handler of the command `setCadreWho`: stores the cleaned `settings.cadreWho` (no key when nothing differs from the default). */
export function handleSetCadreWho(s: AppState, c: CommandOf<'setCadreWho'>, _ctx: Ctx): Result {
  const { cadreWho: _old, ...rest } = s.settings;
  const next = readCadreWho(c.cadreWho);
  return {
    state: { ...s, settings: { ...rest, ...(next ? { cadreWho: next } : {}) } },
    text: c.text || 'Σ.Ι. και καταστάσεις στελεχών: αλλαγή',
    files: [],
  };
}
