// Which topics and lines of the «Οδηγός χρήσης» belong to an open function («Ρυθμίσεις › Λειτουργίες»).
//
// Purpose: `guideView(settings)` answers `topic(id)` and `line(mark)`; `visibleLines(body, line)` drops the lines of a
//   closed function and takes the marks off. A mark is the start of a line: `@outs `, `@guard,hkai ` (either one
//   keeps it), `@guard @cadre ` (both needed), `@p ` / `@c ` (soldiers / cadre). A hidden `## ` heading takes its block.
// Does NOT: hold a text (guideText.ts and guide*.ts) or decide the rule of a function (shared/lib/functions.ts). With
//   everything open nothing is left out and no mark shows.
// Owner layer: renderer, next to guideTopic.ts: the light list of titles (Ctrl+K) and the texts ask the same table
//   (@decision Michael 23/12, «κλειστές λειτουργίες»).
// Covering test: test/closed-guide.test.ts.
import type { Settings } from '../core/model/settings';
import { fnShown, screenShown, sideShown } from './shared/lib/functions';
import { placeShown, settingShown } from './shared/lib/sectionRules';

type Hide = Pick<Settings, 'hide'>;

/** One function, or `p` / `c` for a side; `records` = any status page. */
const open = (st: Hide, fn: string): boolean => {
  if (fn === 'p' || fn === 'c') return sideShown(st, fn);
  return fn === 'records' ? screenShown(st, 'records') : fnShown(st, fn);
};

/** Any of the functions of a list is open. */
const any = (st: Hide, list: string): boolean => list.split(',').some((fn) => open(st, fn));

/** The functions a topic is about (any of them keeps it); a topic with no row always shows. */
const TOPIC_NEEDS: Record<string, string> = {
  people: 'people',
  declare: 'records',
  cadre: 'cadre',
  'cadre-leave': 'cadre',
  'cadre-plan': 'cadre.plan',
  guard: 'guard',
  rules: 'guard',
  outs: 'outs',
  medical: 'records',
  strength: 'strength',
  // the topic «hkai» also holds the blocks of penalties, leaves and requests
  hkai: 'hkai,records.pun,records.leave,records.req',
  hd: 'hd',
  weapons: 'weapons',
  vehicles: 'vehicles',
  reports: 'reports',
  'rep-new': 'reports',
  'rep-excel': 'reports',
  'rep-tables': 'reports',
  'rep-numbers': 'reports',
  notes: 'notes',
  print: 'guard,outs,hkai,hd,reports,weapons,vehicles,cadre,records,people',
  analyses: 'analyses',
  ends: 'ends',
  measures: 'cadre.measures',
  'hk-setup': 'hkai',
  'svc-wizard': 'guard',
  'own-fields': 'people,cadre',
  'set-centre': 'p',
  'set-mode': 'p',
  adik: 'records.leave',
  tplmap: 'guard,outs,hkai,people,cadre',
  moves: 'records.kin',
};

/** The topics of a section of «Ρυθμίσεις» show with their section. */
const TOPIC_SECTION: Record<string, string> = {
  'set-heads': 'heads',
  'set-rooms': 'rooms',
  'set-duty': 'duty',
  'set-cadre-duty': 'cadreDuty',
  'set-assets': 'assets',
  'set-lists': 'lists',
  'set-files': 'files',
  'set-look': 'look',
  'set-esso': 'esso',
};

/** The titles that name several functions: only the open ones, or the title as written with all of them open. */
const TITLES: Record<string, (st: Hide, title: string) => string> = {
  hkai: (st, title) => {
    const pages = [
      open(st, 'records.pun') && 'Ποινές',
      open(st, 'records.leave') && 'Άδειες',
      open(st, 'records.req') && 'Αιτήσεις',
    ].filter(Boolean);
    if (!open(st, 'hkai')) return pages.join(', ');
    if (pages.length === 3) return title;
    return 'ΗΚΑΙ' + (pages.length ? ' (και οι ' + pages.join(', ') + ' των Καταστάσεων)' : '');
  },
  'own-fields': (st, title) => {
    const sides = [open(st, 'people') && 'Στρατιώτες', open(st, 'cadre') && 'Στελέχη'].filter(Boolean);
    return sides.length === 1 ? 'Δικά μου πεδία (' + sides[0] + ')' : title;
  },
};

/** What of the guide shows. */
export interface GuideView {
  topic: (id: string) => boolean;
  title: (id: string, title: string) => string;
  line: (mark: string) => boolean;
  /** A page that a guide link opens (false = the link is a plain label). */
  place: (view: string, params?: Record<string, string>) => boolean;
}

/** The guide of the open functions. */
export function guideView(st: Hide): GuideView {
  return {
    topic: (id) =>
      (!TOPIC_NEEDS[id] || any(st, TOPIC_NEEDS[id])) && (!TOPIC_SECTION[id] || settingShown(st, TOPIC_SECTION[id])),
    title: (id, title) => TITLES[id]?.(st, title) ?? title,
    line: (mark) => any(st, mark),
    place: (view, params) => placeShown(st, view, params),
  };
}

const MARK = /^\s*@([a-z][a-z.,]*) /;

/** The marks in front of a line (all must show) and the line without them. */
const unmark = (raw: string): { marks: string[]; text: string } => {
  const mark = MARK.exec(raw);
  if (!mark) return { marks: [], text: raw };
  const rest = unmark(raw.slice(mark[0].length));
  return { marks: [mark[1], ...rest.marks], text: rest.text };
};

/** @returns the lines of a topic text that show, without their marks */
export function visibleLines(body: string, line: GuideView['line'] = () => true): string[] {
  let skipping = false;
  return body.split('\n').flatMap((raw) => {
    const { marks, text } = unmark(raw);
    const open = marks.every(line);
    const heading = text.trim().startsWith('## ');
    if (heading) skipping = !open;
    if (skipping || !open) return [];
    return [text];
  });
}
