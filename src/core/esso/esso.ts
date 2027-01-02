// ΕΣΣΟ (the series of conscripts): which one runs now, which follows, and what stays when a new one starts.
//
// Purpose: the series and the names (`ESSO_SERIES`, `essoName`, `essoPersonTxt`, `sameEsso`), reading one from text
//   (`parseEsso`), the current and next one (`currentEsso`, `essoOfPeople`, `essoLabel`, `nextEsso`), the state of a
//   new ΕΣΣΟ (`freshState`) and the archive manifest (`EssoManifest`, `isManifest`, `archiveDirName`, `restoredPath`).
// Does NOT: touch any file (src/main copies the archive), or decide when a new ΕΣΣΟ starts.
// Owner layer: core/esso (no fs, no Electron, no React); imports core/notes (normNote) and, through officeData.ts, the saved-view reader.
// Why: the header of the app, the Δυναμολόγιο reader and the «new ΕΣΣΟ» wizard must name a series the same way.
// Covering tests: test/esso.test.ts, test/notes.test.ts, test/own-fields-esso.test.ts.
import { emptyState, type AppState } from '../model/state';
import type { Person } from '../model/person';
import type { Settings } from '../model/settings';
import { normNote } from '../notes/notes';
import type { ISODate } from '../lib/dates';
import { norm } from '../lib/text';
import type { Esso, EssoSeries } from '../model/documents';
import { officeData } from './officeData';
import { dutyKeep, fixedKept, guestsKept } from './dutyKeep';
import { stayData } from './stayers';
import { keptRoomPlans } from './roomPlanKeep';
export type { Esso, EssoSeries } from '../model/documents';

/** The four series of a year, in order. */
export const ESSO_SERIES: EssoSeries[] = ['Α', 'Β', 'Γ', 'Δ'];

/** The name as the app shows it: «Γ΄ ΕΣΣΟ 2026». */
export const essoName = (e: Esso) => e.s + '΄ ΕΣΣΟ ' + e.y;
/** The form in `Person.essos` and in the Δυναμολόγιο: «2026 Γ΄». */
export const essoPersonTxt = (e: Esso) => e.y + ' ' + e.s + '΄';
/** True when both are given and have the same series and year. */
export const sameEsso = (a: Esso | null | undefined, b: Esso | null | undefined) =>
  !!a && !!b && a.s === b.s && a.y === b.y;

/** «2026 Γ΄», «Γ' ΕΣΣΟ 2026», «Γ 2026», «ΔΥΝΑΜΟΛΟΓΙΟ Β ΕΣΣΟ 2026» become { s, y }; null when it is not one. */
export function parseEsso(raw: unknown): Esso | null {
  const t = norm(raw).replace(/[A-D]/g, (c) => 'ΑΒΓΔ'['ABCD'.indexOf(c)]);
  const m = /(?:^|[^Α-Ω])([Α-Δ])\s*['΄’`]?\s*(?:ΕΣΣΟ)?\s*(20\d\d)\b/.exec(t) || /\b(20\d\d)\s*([Α-Δ])(?![Α-Ω])/.exec(t);
  if (!m) return null;
  const [s, y] = /^\d/.test(m[1]) ? [m[2], m[1]] : [m[1], m[2]];
  return { s: s as EssoSeries, y: +y };
}

/** The most frequent ΕΣΣΟ of the people in strength. */
export function essoOfPeople(people: Person[]): Esso | null {
  const n = new Map<string, number>();
  for (const p of people) if (p.active && p.essos) n.set(p.essos, (n.get(p.essos) || 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1])[0];
  return top ? parseEsso(top[0]) : null;
}
/**
 * The current ΕΣΣΟ. It is kept in Ρυθμίσεις (`settings.essos`); when it is not set, it is the most frequent ΕΣΣΟ of
 * the people in strength (the «2026 Γ΄» that the Δυναμολόγιο writes).
 * @decision Michael 17/10: which ΕΣΣΟ runs now, which follows, and what stays when a new one starts.
 */
export const currentEsso = (s: { settings: Settings; people: Person[] }): Esso | null =>
  s.settings.essos || essoOfPeople(s.people);
/** What the app shows (top right etc.): the name of the current ΕΣΣΟ, or '' when there is none. */
export const essoLabel = (s: { settings: Settings; people: Person[] }): string => {
  const e = currentEsso(s);
  return e ? essoName(e) : '';
};

/**
 * The next one: after Δ΄ comes Α΄ of the next year. Without a current one it comes from the month (Jan-Mar Α΄,
 * Apr-Jun Β΄, Jul-Sep Γ΄, Oct-Dec Δ΄).
 */
export function nextEsso(cur: Esso | null, today: ISODate): Esso {
  if (!cur) return { s: ESSO_SERIES[Math.floor((+today.slice(5, 7) - 1) / 3)], y: +today.slice(0, 4) };
  const i = ESSO_SERIES.indexOf(cur.s);
  return i === 3 ? { s: 'Α', y: cur.y + 1 } : { s: ESSO_SERIES[i + 1], y: cur.y };
}

/** The end of training of a new series: a real ISO day that is not before the first day (PB.4a); anything else is left out. */
const validEnd = (end: string | undefined, from: ISODate): end is ISODate =>
  !!end && /^\d{4}-\d{2}-\d{2}$/.test(end) && end >= from;

/**
 * The state of the new ΕΣΣΟ. Everything that belongs to the soldiers of the previous one goes (people, statuses,
 * duties, capabilities, requests, ΗΚΑΙ, duty check); the rules, the settings of the unit, the duties, the lists, the
 * holidays, the templates of the forms and the cadre stay (list, statuses, leave and exemption balances, «δεν θέλει
 * υπηρεσία», the duty schedule and their posts in the guards (negative pid, with the `via` that ties them; the other
 * guard posts go) and the weapons and
 * material register with its history (the holders and drivers that are people go, because the numbers of the people
 * start again from 1: the item becomes ΑΧΡΕΩΤΟ). The Excel files of the old soldiers are no longer sources (the cadre files stay linked); the
 * folder of the files becomes the folder of the new one (`outputDir`) and the forms go there (without a folder of their
 * own). The duty form starts from ΣΒΕΝ, like every new series. Notes: the general ones and those of the cadre stay;
 * those of the soldiers of the old ΕΣΣΟ stay in its archive.
 * The office's own data stays too (`officeData`): the own fields of the cards (soldiers' values only for `stay`), the
 * saved views (one about a soldier who goes is dropped) and the orders between offices; proposals go.
 * @param unit unit kind, header and unit of the title as set in the first step (empty = as it was)
 * @param roomBeds PB.4b: the bed limits of the step «Θάλαμοι» (`Settings.roomBeds`); missing = as they were, `{}` = none
 * @param stay ids of the soldiers who stay (step «Ποιοι μένουν;», P-245): they keep their record (ΑΣΜ, room, Σ.Ι.,
 *   weapon), states, seats, «Ποιος κάνει τι», «Καμία υπηρεσία», notes, requests, the duties of the month and the
 *   register items they hold; none or missing = every soldier goes, as always
 */
export function freshState(
  s: AppState,
  e: Esso,
  today: ISODate,
  outputDir: string,
  unit?: Pick<Settings, 'unitKind' | 'unit' | 'unitName'>,
  stay?: ReadonlySet<number>,
  roomBeds?: Record<string, number>,
): AppState {
  const st = s.settings;
  const forms = Object.fromEntries(
    Object.entries(st.forms || {})
      .map(([k, b]) => {
        const c = { ...b };
        delete c.dir;
        return [k, c];
      })
      .filter(([, b]) => Object.values(b as object).some((v) => v !== undefined && v !== '')),
  );
  const settings: Settings = {
    ...st,
    essos: { s: e.s, y: e.y, from: today, ...(validEnd(e.end, today) ? { end: e.end } : {}) },
    // the cadre stay, so their Excel stays linked (P-247); the files of the soldiers' lists are no longer sources
    sources: Object.fromEntries(Object.entries(st.sources || {}).filter(([k]) => k === 'cadres' || k === 'cadreAbs')),
    newDirs: {},
    forms,
    outputDir,
    fixed: {},
    phase: 'sven',
    baselineReviewed: true,
    ...(unit || {}),
  };
  if (roomBeds) {
    if (Object.keys(roomBeds).length) settings.roomBeds = roomBeds;
    else delete settings.roomBeds;
  }
  const kept = stay?.size ? stayData(s, stay) : null;
  const stayed = new Set((kept?.people || []).map((p) => p.id));
  const cadrePids = new Set(s.cadreList.map((c) => c.pid));
  const alive = (pid: number) => stayed.has(pid) || (pid < 0 && cadrePids.has(pid));
  settings.fixed = fixedKept(st.fixed, alive);
  if (st.guests) settings.guests = guestsKept(st.guests, alive);
  const cadre = cadreAndRegister(s, stayed);
  return {
    ...emptyState(),
    ...cadre,
    ...officeData(s, stayed),
    ...(kept || {}),
    ...dutyKeep(s, alive, kept?.guards ?? cadre.guards ?? {}),
    rules: s.rules,
    settings,
    // empty lists, never missing: the store writes every kv key and an undefined one cannot be bound (P-243)
    gone: [],
    outStay: kept?.outStay || {},
    cadreList: s.cadreList,
    cadreAbs: s.cadreAbs,
    ...keptRoomPlans(s, new Set((kept?.people || []).map((p) => p.id))),
    notes: kept
      ? kept.notes || []
      : (s.notes || [])
          .map(normNote)
          .filter((n) => !n.pids || n.cids)
          .map(({ pids: _x, ...n }) => n),
  };
}

/** The guard posts held by cadre members (negative pid), by day; days with none are left out. */
function cadreGuards(all: AppState['guards'] | undefined): AppState['guards'] {
  const guards: AppState['guards'] = {};
  for (const [d, day] of Object.entries(all || {})) {
    const kept = Object.fromEntries(Object.entries(day).filter(([, pid]) => pid < 0));
    if (Object.keys(kept).length) guards[d] = kept;
  }
  return guards;
}

/** What a new ΕΣΣΟ keeps of the cadre data and the register (check Π6, 25/11); keys missing in `s` stay missing. */
function cadreAndRegister(s: AppState, stay: ReadonlySet<number>): Partial<AppState> {
  const keep: Partial<AppState> = {};
  if (s.cadreGrants) keep.cadreGrants = s.cadreGrants;
  if (s.weaponPlans) keep.weaponPlans = s.weaponPlans; // the drawing of the weapons room
  if (s.cadreNoDuty) keep.cadreNoDuty = s.cadreNoDuty;
  if (s.cadreDutyOf) keep.cadreDutyOf = s.cadreDutyOf;
  // guards: only the posts of the cadre stay (negative pid), because their exemptions come from them (cadre/balance.ts);
  // days left empty go
  const guards = cadreGuards(s.guards);
  if (Object.keys(guards).length) keep.guards = guards;
  // `via` stays while the post it points to stays (so the duty counts once); else it goes with the cleared guards
  if (s.cadreDuties)
    keep.cadreDuties = s.cadreDuties.map((x) => {
      if (!x.via) return x;
      const pid = guards[x.date]?.[x.via];
      if (pid != null && s.cadreList.find((c) => c.pid === pid)?.id === x.cid) return x;
      const { via: _via, ...rest } = x;
      return rest;
    });
  // «Μετρά για 1»: only the answers of the cadre stay (the soldiers leave)
  if (s.dutyOnce)
    keep.dutyOnce = Object.fromEntries(
      Object.entries(s.dutyOnce)
        .map(([d, l]): [string, string[]] => [d, l.filter((w) => w.startsWith('c:'))])
        .filter(([, l]) => l.length),
    );
  if (s.assets)
    keep.assets = s.assets.map(({ holder, driver, ...rest }) => ({
      ...rest,
      ...(holder && (holder.k !== 'person' || stay.has(holder.pid)) ? { holder } : {}),
      ...(driver && (driver.k !== 'person' || stay.has(driver.pid)) ? { driver } : {}),
    }));
  if (s.assetLog) keep.assetLog = s.assetLog;
  return keep;
}

// ---------------------------------------------------------------------------
// ΕΣΣΟ archive (a folder with the database, the Excel files and ΕΣΣΟ.json)
// ---------------------------------------------------------------------------
/** File name of the manifest inside the folder of an archived ΕΣΣΟ. */
export const MANIFEST = 'ΕΣΣΟ.json';
/** A file in the archive. `copy` is relative to the folder of the archive. */
export interface ArchivedFile {
  orig: string;
  copy: string;
  kind?: string;
  form?: string;
}
/** The manifest `ΕΣΣΟ.json` of an archived ΕΣΣΟ. */
export interface EssoManifest {
  app: 'grafeio-ilis';
  v: 1;
  name: string; // «Β΄ ΕΣΣΟ 2026» (or «ΕΣΣΟ» when it was not known)
  esso?: Esso;
  at: string; // when it was archived (YYYY-MM-DD HH:MM)
  version: string; // version of the app
  people: number; // in strength at that moment
  files: ArchivedFile[];
  outDirs: string[]; // where the forms that were produced stayed (they are not copied)
  guest?: true; // PF.1: the archive of a hosted (guest) series made by «Τέλος ΕΣΣΟ…»; an older version ignores it
}
/** True when `x` has the shape of an `EssoManifest` written by this app. */
export function isManifest(x: unknown): x is EssoManifest {
  const m = x as EssoManifest;
  return !!m && m.app === 'grafeio-ilis' && m.v === 1 && typeof m.name === 'string' && Array.isArray(m.files);
}
/** The name of a folder in the archive: «Β΄ ΕΣΣΟ 2026 (έως 17-10-2026)». Characters not allowed become '-'. */
export const archiveDirName = (name: string, day: ISODate) =>
  (name + ' (έως ' + day.slice(8, 10) + '-' + day.slice(5, 7) + '-' + day.slice(0, 4) + ')').replace(
    /[\\/:*?"<>|]/g,
    '-',
  );
/**
 * On restore: the file stays where it was if it still exists; otherwise (e.g. another PC) the copy in the ΕΣΣΟ archive.
 * @param copyPath turns the relative `copy` of a file into a full path
 * @param exists tells whether a file exists
 */
export function restoredPath(
  orig: string,
  m: EssoManifest,
  copyPath: (rel: string) => string,
  exists: (f: string) => boolean,
): string {
  if (exists(orig)) return orig;
  const f = m.files.find((x) => x.orig === orig);
  return f && exists(copyPath(f.copy)) ? copyPath(f.copy) : orig;
}
