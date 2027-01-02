// «Ποιος κάνει τι» (Υπηρεσίες): the columns and cells of the capability table, and the days a person does no duty.
//
// Purpose: `capCols` / `capCell` / `capDefault` / `capLabel`, `skipOn` / `skipTxt` (weekdays off and one-off
//   exceptions), `offDayBlock`, `capBlock` (why a person is blocked for a post by their capability).
// Does NOT: decide the rest, order or statuses rules (dutyCheck.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: The same data feeds the screen «Ποιος κάνει τι» and the file «Δυνατότητα υπηρεσιών» (s.caps), so the columns are
//   built once here.
// Covering tests: test/who-does.test.ts, test/duty-columns.test.ts, test/excel-caps.test.ts.
import { dm, DOW_FULL, type ISODate, weekday } from '../lib/dates';
import { allBlocks, defaultCaps, manOf } from './capability';
import { personMap } from './indexes';
import { type BlockDef, CAP_ACC, CAP_KINDS, type DutyKind, type Phase, type Post } from '../model/duty';
import type { CapKey } from '../model/dutyRules';
import type { Person, Skip } from '../model/person';
import type { Settings } from '../model/settings';
import { phaseBlocks, rootOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import { guestBlock } from '../esso/guests';
import { needBlock } from './needRule';
import { type Blk, siAllows, siOf } from '../people/si';
import { LY_IDS } from '../model/splitLy';

/**
 * A column of the «Ποιος κάνει τι» table (Υπηρεσίες): the kinds of duty of the form (θαλαμοφύλακας, οπλοφύλακας,
 * σκοπιά, μαγειρεία, ΤΑΕ) and each own duty separately (πύλη…), from all the forms together (ΣΒΕΝ, ΣΠΕΝ, the user's
 * own), then one column each for Λ/Υ (`ly1`) and Δ/Υ (`dy1`). Not the hidden ones. A new duty becomes a column by
 * itself. The data is the same as the file «Δυνατότητα υπηρεσιών» (`s.caps`), except these two (and `none`): the file
 * has no column for them.
 * @decision Michael 18/10: «Ποιος κάνει τι».
 */
export interface CapCol {
  key: CapKey;
  kind: DutyKind;
  label: string;
  short: string;
  armed: boolean;
  phases: Phase[];
  block?: BlockDef;
}

const colsIdx = new WeakMap<Settings, CapCol[]>();

/** The key of the switch «Καμία υπηρεσία» in `s.caps[pid]` (not a column of `capCols`: it has its own place). */
export const NONE_KEY = 'none';
/** The name of the column of Λ/Υ and Δ/Υ. */
export const LY_LABEL = 'Λ/Υ – Δ/Υ';
/** The reason of the switch «Καμία υπηρεσία» when it blocks a duty. */
export const NONE_WHY = 'Καμία υπηρεσία (το όρισες εσύ)';

const CAP_SHORT: Partial<Record<DutyKind, string>> = { th: 'Θαλαμοφ.', op: 'Οπλοφ.', other: 'Άλλες' };

/** The columns of the «Ποιος κάνει τι» table for the settings (see `CapCol`), cached per settings object. */
export function capCols(st: Settings): CapCol[] {
  let out = colsIdx.get(st);
  if (out) return out;
  const kinds = new Map<DutyKind, CapCol>();
  const own = new Map<string, CapCol>();
  const ly = new Map<string, CapCol>();
  for (const [ph, bs] of phaseBlocks(st))
    for (const b of bs) {
      if (b.hidden) continue;
      if (b.kind === 'ly') {
        lyCol(st, ly, b, ph);
        continue;
      }
      const m = b.custom ? own : kinds;
      // a new version (BlockDef.of) shares the column of its first duty
      const id = b.custom ? rootOf(st, b.id) : b.kind;
      let c = (m as Map<string, CapCol>).get(id);
      if (!c) {
        c = b.custom
          ? {
              key: ('b:' + id) as CapKey,
              kind: b.kind,
              label: b.name,
              short: b.name,
              armed: b.armed,
              phases: [],
              block: b,
            }
          : {
              key: b.kind,
              kind: b.kind,
              label: capLabel(b.kind),
              short: CAP_SHORT[b.kind] || capLabel(b.kind),
              armed: false,
              phases: [],
            };
        (m as Map<string, CapCol>).set(id, c);
      }
      if (!b.custom && b.armed) c.armed = true;
      if (!c.phases.includes(ph)) c.phases.push(ph);
    }
  out = [
    ...CAP_KINDS.filter(([k]) => kinds.has(k)).map(([k]) => kinds.get(k)!),
    ...own.values(),
    ...LY_IDS.flatMap((id) => (ly.has(id) ? [ly.get(id)!] : [])),
  ];
  colsIdx.set(st, out);
  return out;
}

// The column of Λ/Υ or Δ/Υ: one for all the sets and versions, with the name of the first one found
function lyCol(st: Settings, cols: Map<string, CapCol>, b: BlockDef, ph: Phase): void {
  const id = rootOf(st, b.id);
  let c = cols.get(id);
  if (!c)
    cols.set(id, (c = { key: id as CapKey, kind: 'ly', label: b.name, short: b.name, armed: false, phases: [] }));
  if (b.armed) c.armed = true;
  if (!c.phases.includes(ph)) c.phases.push(ph);
}

/**
 * One cell: does or does not, and from where. `auto` = from Σ.Ι. / post (or nothing), `man` = the sergeant, `force` =
 * does it despite the Σ.Ι. / the post (`why` = what it overrides).
 */
export interface CapCell {
  on: boolean;
  src: 'auto' | 'man' | 'force';
  why: string;
}

const lyIdx = new WeakMap<Settings, Blk[]>();

/**
 * Λ/Υ or Δ/Υ (`id` = its block id) in the Σ.Ι. table, as a duty (`siAllows` / `siCellOf` take it like any other): its
 * default reads the other duties of both forms, and an armed one also the rule of the unarmed. The others are cached
 * per settings object.
 */
export function lyBlk(st: Settings, id: string, armed = false): Blk {
  let others = lyIdx.get(st);
  if (!others) lyIdx.set(st, (others = allBlocks(st).filter((x) => !x.hidden && x.kind !== 'ly')));
  return { id, root: rootOf(st, id), armed, others };
}

/** The reason a person does not do a column by default (post or Σ.Ι.), or null. */
export function capDefault(s: AppState, p: Person, col: CapCol): string | null {
  // Λ/Υ-Δ/Υ: a post holder enters only by hand (the fill never picks him, as before): not a «does not do» here
  if (col.kind === 'ly')
    return p.post || siAllows(p, lyBlk(s.settings, col.key, col.armed), s.settings.lists) ? null : lySi(s, p);
  if (col.block)
    return p.post
      ? 'Πόστο: ' + p.post
      : siAllows(p, col.block, s.settings.lists)
        ? null
        : 'Σ.Ι. ' + siOf(p, s.settings.lists).text;
  return (
    defaultCaps(
      p,
      s.settings.lists,
      allBlocks(s.settings).filter((b) => !b.custom),
    )[col.kind] || null
  );
}

const lySi = (s: AppState, p: Person) => 'Σ.Ι. ' + siOf(p, s.settings.lists).text;

/** The cell of a person in a column: the sergeant's setting first, then the default. */
export function capCell(s: AppState, p: Person, col: CapCol): CapCell {
  const block = col.kind === 'ly' ? col.key : col.block && rootOf(s.settings, col.block.id);
  const v = manOf(s.caps[p.id] || {}, block, col.kind, !!col.block);
  if (typeof v === 'string') return { on: false, src: 'man', why: v };
  const def = capDefault(s, p, col);
  if (def) return v === null ? { on: true, src: 'force', why: def } : { on: false, src: 'auto', why: def };
  return { on: true, src: 'auto', why: '' };
}

/**
 * Text of a one-off exception: «Εξαίρεση dd/mm-dd/mm: reason». A group exception (PR 2.4) reads «Χωρίς υπηρεσία ως dd/mm»
 * or «Χωρίς ένοπλη ως dd/mm», with the reason after it when there is one.
 */
export const skipTxt = (k: Skip) =>
  k.armed || k.grp
    ? (k.armed ? 'Χωρίς ένοπλη ως ' : 'Χωρίς υπηρεσία ως ') + dm(k.to) + (k.why ? ': ' + k.why : '')
    : 'Εξαίρεση ' + dm(k.from) + (k.to > k.from ? '-' + dm(k.to) : '') + (k.why ? ': ' + k.why : '');

/**
 * The one-off exception (from-to) of a person that covers `date`. With `armed` (the seat is armed) an exception that
 * blocks only armed seats counts; without it (a day off, no seat in question) it does not.
 */
export function skipOn(p: Person | undefined, date: ISODate, armed = false): Skip | undefined {
  return p?.skips?.find((k) => k.from <= date && date <= k.to && (!k.armed || armed));
}

/**
 * Why a person does no duty on a day: a one-off exception or a weekday off. The day that counts is the day of the duty
 * (a cycle e.g. 14:00 to 14:00). The auto-fill, «Επόμενος», the rotation and the weekend «owed» rule all pass through
 * here.
 * @decision λοχίας 12/10: weekdays without duty.
 * @param post the seat in question: an exception «Χωρίς ένοπλη…» (PR 2.4, P-262) blocks only an armed one; without a seat
 *   it is not a day off
 * @decision Michael 24/10: one-off exceptions from-to.
 */
export function offDayBlock(s: AppState, date: ISODate, pid: number, post?: Post | null): string | null {
  const p = personMap(s.people).get(pid);
  if (!p) return null;
  const k = skipOn(p, date, !!post?.armed);
  if (k) return skipTxt(k);
  const w = p.offDays;
  if (!w || !w.length) return null;
  const d = weekday(date);
  return w.includes(d) ? 'Δεν κάνει υπηρεσία ' + DOW_FULL[d] : null;
}

/** True when the sergeant switched «Καμία υπηρεσία» on for the person (`s.caps[pid].none`). */
export const noDutySet = (s: AppState, pid: number): boolean => typeof s.caps[pid]?.[NONE_KEY] === 'string';

/**
 * Like the capability of the duties: the auto-fill does not put him, by hand he enters only with a reason (null = may
 * enter). Order: a day off, the switch «Καμία υπηρεσία», guests, own fields, the sergeant's cell of the duty, the post,
 * the Σ.Ι. Λ/Υ and Δ/Υ go the same way; only a post holder is not blocked there (`skipsPost` keeps the fill away).
 * @decision Michael 6/12: «Λ/Υ – Δ/Υ» column and «Καμία υπηρεσία» switch.
 */
export function capBlock(s: AppState, date: ISODate, pid: number, post?: Post | null): string | null {
  const off = offDayBlock(s, date, pid, post);
  if (off) return off;
  if (!post) return null;
  if (noDutySet(s, pid)) return NONE_WHY;
  const ly = post.kind === 'ly';
  const b = post.block ? allBlocks(s.settings).find((x) => x.id === post.block) : undefined;
  // PD.2a: a guest ΕΣΣΟ soldier only takes a service shared with the ΕΣΣΟ (the early return costs nothing with the switch off)
  if (s.settings.centreToo && b?.who !== 'cadre') {
    const gb = guestBlock(s.settings, personMap(s.people).get(pid), !!b?.essoShare);
    if (gb) return gb;
  }
  // «Ζητά από τα δικά μου πεδία», «Αυστηρά»: also when «Ποιος κάνει τι» says «κάνει» by hand
  const miss = needBlock(s, date, pid, post);
  if (miss) return miss;
  const custom = !!b?.custom;
  const what = custom || (ly && b) ? b!.name : CAP_ACC[post.kind] || post.kind;
  const no = (why: string) => 'Δεν κάνει ' + what + ' (' + why + ')';
  // the person's «Δυνατότητα υπηρεσιών»: «does not do» with a reason, or an explicit «does» (null) that wins over the
  // post and the Σ.Ι.
  const man = manOf(s.caps[pid] || {}, rootOf(s.settings, post.block), post.kind, custom);
  if (man) return no(man);
  if (man === null) return null;
  const p = personMap(s.people).get(pid);
  if (!p) return null;
  // a post holder enters Λ/Υ and Δ/Υ by hand (the fill skips him: `skipsPost`)
  if (p.post) return ly ? null : no('Πόστο: ' + p.post);
  // Σ.Ι.: per duty (Ρυθμίσεις › Σ.Ι.)
  const blk = ly ? lyBlk(s.settings, post.block, post.armed) : { id: post.block, armed: post.armed };
  return siAllows(p, blk, s.settings.lists)
    ? null
    : no('Σ.Ι. ' + siOf(p, s.settings.lists).text);
}

/** Greek name of a duty kind. */
export const capLabel = (k: DutyKind) => CAP_KINDS.find((x) => x[0] === k)?.[1] || k;
