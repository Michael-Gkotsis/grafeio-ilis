// A clash of two desks in plain words: what the record is, and both values (improvement 1).
//
// Purpose: `clashWords` (kind, which record, the value in force, the covered value) and `ofDesk` («του 3ου Γραφείου»).
// Does NOT: show an id or JSON, write anything, or know the desks (the screen adds their names).
// Owner layer: core/org (pure: no fs, no Electron, no React).
// Why: the user decides between two values, so each must be a word of the app: a name, a date, a text. What has no words
//   is named by its area.
// Covering test: test/levels-desk-clash.test.ts.
import { postsOn } from '../duty/posts';
import { seatMap } from '../duty/indexes';
import { dmy } from '../lib/dates';
import { postTxt } from '../model/blocks';
import type { AppState } from '../model/state';
import { TYPES, type Status } from '../model/status';
import { ownText } from '../people/ownFields';
import { rankTxt } from '../people/ranks';
import type { OwnField } from '../model/ownField';
import type { Person } from '../model/person';
import type { DeskClash } from './deskClash';
import { idParts, withRecord } from './deskRecord';
import { DESK_AREAS } from './desks';

export interface ClashWords {
  /** «Σημείωση», «Υπηρεσία», … */
  kind: string;
  /** Which one: a name, a date and seat, the label of a setting. '' when the values say it all. */
  what: string;
  win: string;
  lose: string;
}

export const DELETED = 'Σβήστηκε';
const NEWER = 'Η νεότερη αλλαγή';
const OTHER = 'Η άλλη αλλαγή';

type Bag = Record<string, unknown>;

const PERSON_LABELS: Record<string, string> = {
  rank: 'Βαθμός',
  origin: 'Προέλευση',
  spec: 'Ο/Σ',
  last: 'Επώνυμο',
  first: 'Όνομα',
  father: 'Πατρώνυμο',
  asm: 'ΑΣΜ',
  phone: 'Τηλέφωνο',
  room: 'Θάλαμος',
  si: 'Σ.Ι.',
  post: 'Πόστο',
  role: 'Ρόλος',
  essos: 'ΕΣΣΟ',
  notes: 'Παρατηρήσεις',
  weapon: 'Όπλο',
  rack: 'Θέση στον οπλοβαστό',
  active: 'Σε δύναμη',
};

const SETTING_LABELS: Record<string, string> = {
  unit: 'Επικεφαλίδα μονάδας',
  unitName: 'Όνομα μονάδας',
  unitKind: 'Είδος μονάδας',
  place: 'Τόπος υπογραφών',
  signers: 'Υπογράφοντες',
  sigs: 'Υπογραφές εντύπων',
  blocks: 'Υπηρεσίες ΣΒΕΝ',
  blocksSpen: 'Υπηρεσίες ΣΠΕΝ',
  holidays: 'Αργίες',
  phase: 'Σετ υπηρεσιών σε ισχύ',
  cadre: 'Στελέχη της ΗΚΑΙ',
  rooms: 'Θάλαμοι',
  lists: 'Λίστες',
  hkai: 'Ρυθμίσεις ΗΚΑΙ',
};

const short = (t: string, max = 60): string => (t.length > max ? t.slice(0, max - 1) + '…' : t);
const dayText = (v: string): string => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? dmy(v) : v);

/** One value as a word, or '' when it has none (an object or a list). */
function plain(v: unknown): string {
  if (v === undefined || v === null || v === '') return '—';
  if (typeof v === 'boolean') return v ? 'Ναι' : 'Όχι';
  if (typeof v === 'string') return short(dayText(v));
  return typeof v === 'number' ? String(v) : '';
}

/** The keys whose values differ between two records. */
const differing = (a: Bag | undefined, b: Bag | undefined): string[] =>
  [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])].filter(
    (k) => JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k]),
  );

const nameOf = (p: Person | undefined): string =>
  p ? [rankTxt(p), p.last, p.first && p.first[0] + '.'].filter(Boolean).join(' ') : '';

const person = (s: AppState, pid: unknown): string => nameOf(seatMap(s).get(Number(pid)));

/** Two records as words: the field both changed, else the whole-record words. */
function fields(a: unknown, b: unknown, labels: Record<string, string>): [string, string] {
  if (a === undefined || b === undefined) return [a === undefined ? DELETED : NEWER, b === undefined ? DELETED : OTHER];
  const keys = differing(a as Bag, b as Bag);
  const key = keys.find((k) => labels[k]);
  if (!key) return [NEWER, OTHER];
  const say = (x: unknown): string => {
    const text = plain((x as Bag)[key]);
    return text ? `${labels[key]}: ${text}` : labels[key];
  };
  const [win, lose] = [say(a), say(b)];
  return win === lose ? [NEWER, OTHER] : [win, lose];
}

type Make = (s: AppState, key: string, win: unknown, lose: unknown) => ClashWords;

const both = (kind: string, what: string, win: string, lose: string): ClashWords => ({ kind, what, win, lose });

const note: Make = (_s, _k, win, lose) => {
  const text = (x: unknown): string => (x === undefined ? DELETED : short((x as { text?: string }).text ?? ''));
  const [a, b] = [text(win), text(lose)];
  if (a !== b) return both('Σημείωση', '', a, b);
  const [w, l] = fields(win, lose, { done: 'Έγινε', rem: 'Υπενθύμιση', remAt: 'Ώρα υπενθύμισης' });
  return both('Σημείωση', a, w, l);
};

const ownField: Make = (s, _k, win, lose) => {
  const a = win as OwnField | undefined;
  const b = lose as OwnField | undefined;
  const f = (a ?? b) as OwnField | undefined;
  const key = differing(a?.vals, b?.vals)[0];
  if (!a || !b || !key) {
    const [w, l] = fields(win, lose, { name: 'Όνομα', hidden: 'Κρυμμένο', items: 'Επιλογές' });
    return both('Δικό μου πεδίο', f?.name ?? '', w, l);
  }
  const [kind, id] = [key.slice(0, 1), key.slice(2)];
  const who = kind === 'p' ? person(s, id) : nameOf(s.cadreList.find((c) => c.id === id) as unknown as Person);
  const say = (x: OwnField): string => ownText(x, key) || '—';
  return both('Δικό μου πεδίο', [who, f?.name].filter(Boolean).join(' · '), say(a), say(b));
};

const view: Make = (_s, _k, win, lose) => {
  const a = win as { name?: string } | undefined;
  const b = lose as { name?: string } | undefined;
  const same = a?.name === b?.name;
  const say = (x: { name?: string } | undefined, other: string): string =>
    x === undefined ? DELETED : same ? other : (x.name ?? '');
  return both('Προβολή πίνακα', (a ?? b)?.name ?? '', say(a, NEWER), say(b, OTHER));
};

const setting: Make = (_s, key, win, lose) => {
  const label = SETTING_LABELS[key] ?? '';
  const say = (x: unknown, other: string): string => plain(x) || other;
  const [a, b] = [say(win, NEWER), say(lose, OTHER)];
  return both('Ρύθμιση', label || DESK_AREAS.forms, a === b ? NEWER : a, a === b ? OTHER : b);
};

const seat: Make = (s, date, win, lose) => {
  const a = (win ?? {}) as Record<string, number>;
  const b = (lose ?? {}) as Record<string, number>;
  const keys = differing(a, b);
  const posts = postsOn(s.settings, date);
  const label = (k: string): string => {
    const post = posts.find((p) => p.k === k);
    return post ? postTxt(post) : k;
  };
  const say = (x: Record<string, number>): string => person(s, x[keys[0]]) || 'Κενή θέση';
  const more = keys.length > 1 ? ` και ${keys.length - 1} ακόμα` : '';
  const what = [dmy(date), keys.length ? label(keys[0]) + more : ''].filter(Boolean).join(' · ');
  return both('Υπηρεσία', what, say(a), say(b));
};

const soldier: Make = (s, key, win, lose) => {
  const who = nameOf((win ?? lose) as Person | undefined) || person(s, key);
  const [w, l] = fields(win, lose, PERSON_LABELS);
  return both('Στρατιώτης', who, w, l);
};

const days = (x: Status): number => Math.round((Date.parse(x.to) - Date.parse(x.from)) / 86_400_000) + 1;
const statusText = (x: unknown): string => {
  if (x === undefined) return DELETED;
  const st = x as Status;
  const type = TYPES[st.type]?.long ?? st.type;
  const range = st.open
    ? 'από ' + dmy(st.from)
    : st.from === st.to
      ? dmy(st.from)
      : `${dmy(st.from)} – ${dmy(st.to)} · ${days(st)} μέρες`;
  return [st.kind ? `${type} (${st.kind})` : type, range].join(' · ');
};

const status: Make = (s, _k, win, lose) => {
  const who = person(s, ((win ?? lose) as Status | undefined)?.pid);
  const [a, b] = [statusText(win), statusText(lose)];
  if (a !== b) return both('Κατάσταση', who, a, b);
  const [w, l] = fields(win, lose, { note: 'Σημείωση', fromTime: 'Ώρα αναχώρησης', toTime: 'Ώρα επιστροφής' });
  return both('Κατάσταση', who, w, l);
};

const caps: Make = (s, key, win, lose) =>
  both('Ποιος κάνει τι', person(s, key), win === undefined ? DELETED : NEWER, lose === undefined ? DELETED : OTHER);

function makerOf(id: string): { make?: Make; key: string } {
  const { tbl, key, entry } = idParts(id);
  if (tbl === 'guard') return { make: seat, key };
  if (tbl === 'person') return { make: soldier, key };
  if (tbl === 'status') return { make: status, key };
  if (tbl === 'cap') return { make: caps, key };
  if (entry === undefined) return { key };
  if (key === 'notes') return { make: note, key: entry };
  if (key === 'ownFields') return { make: ownField, key: entry };
  if (key === 'tableViews') return { make: view, key: entry };
  if (key === 'settings') return { make: setting, key: entry };
  return { key };
}

const parsed = (v: string | null): unknown => (v === null ? undefined : JSON.parse(v));

/** The words of a clash, with the names of `s`. */
export function clashWords(c: DeskClash, s: AppState): ClashWords {
  const { make, key } = makerOf(c.key);
  const area = c.area === 'any' ? 'Άλλο στοιχείο' : DESK_AREAS[c.area];
  if (c.big) return both(area, '', NEWER, OTHER);
  const [win, lose] = [parsed(c.win), parsed(c.lose)];
  // the names are those of the record that stays, also for a soldier the winning change removed
  const names = c.key.startsWith('person|') && win === undefined ? withRecord(s, c.key, lose) : s;
  if (make) return make(names, key, win, lose);
  return both(area, '', win === undefined ? DELETED : NEWER, lose === undefined ? DELETED : OTHER);
}

/** «του 3ου Γραφείου» for «3ο Γραφείο», else «του γραφείου «…»». */
export function ofDesk(name: string): string {
  const n = /^(\d+)ο Γραφείο$/.exec(name)?.[1];
  return n ? `του ${n}ου Γραφείου` : `του γραφείου «${name}»`;
}
