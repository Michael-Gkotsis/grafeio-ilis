// The «Ημερήσια Διαταγή» (daily order) data: what is filled from the app, cleaned for saving and turned into tags/HTML.
// @decision Michael 3/11: the page prepared today for tomorrow.
//
// Purpose: `hdAuto`/`hdDocOf` (the page from the data: duty officers, cadre leaves, soldier entries/removals/leaves/
//   penalties exactly as on the back of the «ΗΚΑΙ», and what the user writes: ΛΟΙΠΑ, Τμήμα 2 and 3), `cleanHd`,
//   the Word tags (`HD_TAGS`, `hdTags`, `hdSigLines`, `hdHeadDate`) and the HTML page (`hdPageHtml`).
// Does NOT: write the .docx (src/main/hdDocx.ts does) or store the order (AppState.hd does: the order that was
//   issued is kept as it was issued).
// Owner layer: core/forms (pure: no fs, no Electron, no React); imports core/hkai, core/cadre, core/statuses.
// Why: every line can be changed or deleted in this one order only; the preview, the print without Word and the .docx
//   read the same tags, so they cannot differ.
// Covering tests: test/hd.test.ts, test/audit-1811-phase6.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import {
  hkaiDiaLines,
  hkaiEgrLines,
  hkaiPunLines,
  hkaiSoldierLeaveLines,
  lineText,
  type Line,
} from '../hkai/hkaiText';
import { hkOffText, orderedCadre } from '../cadre/cadre';
import { rankTxt } from '../people/ranks';
import { withRanksOn } from '../people/rankNext';
import { sideOfSoldier } from '../people/rankSide';
import type { Person } from '../model/person';
import { mondayOf } from '../statuses/imer';
import { normGreek, upper } from '../lib/text';
import { dutyCfgOf, serviceOf } from '../cadre/dutyCfg';
import type { AppState } from '../model/state';
import type { Cadre } from '../model/cadreRecord';
import type { Settings } from '../model/settings';
import type { Sig } from './sigs';
import { sigsFor } from './sigs';
import type { HdDoc } from '../model/documents';
import {
  cadreDiaBare,
  cadrePunBare,
  officerOrCivilian,
} from '../hkai/hkaiCadreChanges';
import { type HdHeadView, hdHeadHtml } from './hdHead';
export { type HdHeadView, hdHeadHtml };
export type { HdDoc } from '../model/documents';

/** The five sections of the soldiers' and officers' changes, in the order of the form. */
export const HD_SECTIONS = ['ΕΓΓΡΑΦΕΣ', 'ΔΙΑΓΡΑΦΕΣ', 'ΑΔΕΙΕΣ', 'ΠΟΙΝΕΣ', 'ΛΟΙΠΑ'];
const MON = [
  'ΙΑΝΟΥΑΡΙΟΥ',
  'ΦΕΒΡΟΥΑΡΙΟΥ',
  'ΜΑΡΤΙΟΥ',
  'ΑΠΡΙΛΙΟΥ',
  'ΜΑΪΟΥ',
  'ΙΟΥΝΙΟΥ',
  'ΙΟΥΛΙΟΥ',
  'ΑΥΓΟΥΣΤΟΥ',
  'ΣΕΠΤΕΜΒΡΙΟΥ',
  'ΟΚΤΩΒΡΙΟΥ',
  'ΝΟΕΜΒΡΙΟΥ',
  'ΔΕΚΕΜΒΡΙΟΥ',
];
/** The date as written on the order: «03 ΝΟΕΜΒΡΙΟΥ 2025» (`d`: ISODate). */
export const hdDate = (d: ISODate) => d.slice(8, 10) + ' ' + MON[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
/** The order is prepared today for tomorrow. */
export const hdDefaultDay = (today: ISODate): ISODate => addDays(today, 1);
/** A cadre member as written in the order: rank, (speciality), last, first; CAPITALS. */
export const cadreTxt = (c: Cadre) =>
  upper([rankTxt(c), c.spec ? '(' + c.spec + ')' : '', c.last, c.first].filter(Boolean).join(' '));
/** The names of the active cadre in the cadre order. */
export const hdCadreNames = (s: Pick<AppState, 'cadreList'>): string[] =>
  orderedCadre(s.cadreList || [])
    .filter((c) => c.active)
    .map(cadreTxt);
const texts = (ls: Line[]) => ls.map(lineText);

// the previous orders (before day d); the last one of the same week (Monday-Sunday) gives `ilxos`
const before = (s: Pick<AppState, 'hd'>, d: ISODate): ISODate[] =>
  Object.keys(s.hd || {})
    .filter((x) => x < d)
    .sort();
/**
 * ΑΥΔΜ and Ίλαρχος of the week from the programme of the cadre services (Ρυθμίσεις › Υπηρεσίες στελεχών): which service is
 * which shows from its name (capitals, no accents, dots or spaces): «ΑΥΔΜ», «Α.Υ.Δ.Μ.» → ΑΥΔΜ; «Ίλαρχος εβδομάδας», «Ιλχος» → Ιλχος.
 */
export const HD_ROSTER: { key: 'aydm' | 'ilxos'; re: RegExp }[] = [
  { key: 'aydm', re: /ΑΥΔΜ/ },
  { key: 'ilxos', re: /ΙΛΑΡΧ|ΙΛΧ/ },
];
const svcWord = (t: string) => normGreek(t).replace(/[^Α-ΩA-Z0-9]/g, '');
/** The cadre members in those two services on day `d`, as written in the order, comma-separated; empty when the programme has no services. */
export function hdRosterOn(
  s: Pick<AppState, 'settings' | 'cadreDuties' | 'cadreList'>,
  d: ISODate,
): { aydm: string; ilxos: string } {
  const out = { aydm: '', ilxos: '' };
  const cfg = dutyCfgOf(s.settings);
  if (!cfg.groups.length) return out;
  const cl = new Map((s.cadreList || []).map((c) => [c.id, c]));
  for (const { key, re } of HD_ROSTER) {
    const who: string[] = [];
    for (const x of s.cadreDuties || []) {
      if (x.date !== d) continue;
      const v = serviceOf(cfg, x.svc)?.svc;
      const c = cl.get(x.cid);
      if (v && c && (re.test(svcWord(v.name)) || re.test(svcWord(v.short))) && !who.includes(cadreTxt(c)))
        who.push(cadreTxt(c));
    }
    out[key] = who.join(', ');
  }
  return out;
}

/** Where the value of ΑΥΔΜ and ΙΛΧΟΣ comes from in `hdAuto`: today's cadre services, an earlier order, or nothing. */
export type HdSource = 'roster' | 'prev' | 'none';
// Δ/Ν of the day: the duty officers of the ΗΚΑΙ, else the name typed in the newest earlier order (M7c).
function dnOf(s: AppState, d: ISODate): { dn: string; from?: ISODate } {
  const own = hkOffText(s, d);
  if (own) return { dn: own };
  const day = [...before(s, d)].reverse().find((x) => s.hd?.[x]?.dn);
  return day ? { dn: s.hd![day].dn, from: day } : { dn: '' };
}
/** Where Δ/Ν came from (`dnFrom` = the day of the earlier order when 'prev'); separate from `hdSources`, whose shape is pinned. */
export const hdDnSource = (s: AppState, d: ISODate): { dn: HdSource; dnFrom?: ISODate } => {
  const r = dnOf(s, d);
  return r.from ? { dn: 'prev', dnFrom: r.from } : { dn: r.dn ? 'roster' : 'none' };
};
/**
 * The same choice `hdAuto` makes for `aydm` and `ilxos`, as words for the screen (P-115 a, P-255 f). Never changes what
 * `hdAuto` writes.
 */
export function hdSources(s: AppState, d: ISODate): { aydm: HdSource; ilxos: HdSource } {
  const prev = before(s, d);
  const last = prev.length ? s.hd![prev[prev.length - 1]] : undefined;
  const wk = prev.filter((x) => mondayOf(x) === mondayOf(d));
  const lastWk = wk.length ? s.hd![wk[wk.length - 1]] : undefined;
  const ro = hdRosterOn(s, d);
  return {
    aydm: ro.aydm ? 'roster' : last?.aydm ? 'prev' : 'none',
    ilxos: ro.ilxos ? 'roster' : lastWk?.ilxos ? 'prev' : 'none',
  };
}

/**
 * The soldiers in two views of the state, by the side of the order their lines go to: `up` with the officers (a soldier
 * `sideOfSoldier` does not call an οπλίτης, e.g. a ΔΕΑ), `down` with the οπλίτες. The free texts of the ΗΚΑΙ stay with
 * the οπλίτες only, so they are not written two times.
 */
function soldierSides(s: AppState): { up: AppState; down: AppState } {
  const low = (p: Person) => sideOfSoldier(s.settings.lists, p) === 'nco';
  return {
    up: { ...s, people: s.people.filter((p) => !low(p)), hkaiManual: {} },
    down: { ...s, people: s.people.filter(low) },
  };
}

/** The order of day `d` filled from the data; `aydm`, `dn` (when the day has no duty officers), `t2`, `t3` carry over from the previous order. */
export function hdAuto(state: AppState, d: ISODate): HdDoc {
  const s = withRanksOn(state, d);
  const prev = before(s, d);
  const last = prev.length ? s.hd![prev[prev.length - 1]] : undefined;
  const wk = prev.filter((x) => mondayOf(x) === mondayOf(d));
  const lastWk = wk.length ? s.hd![wk[wk.length - 1]] : undefined;
  const ro = hdRosterOn(s, d); // the programme of the cadre of the day beats the copy of the previous order; what was written by hand in the order of the day (s.hd) does not come through here
  // ranks below Ανθυπασπιστής are written with the οπλίτες, as the ΗΚΑΙ counts them
  const officer = officerOrCivilian(s.settings.lists);
  const nco = (c: Cadre) => !officer(c);
  const { up, down } = soldierSides(s);
  return {
    aydm: ro.aydm || last?.aydm || '',
    dn: dnOf(s, d).dn,
    ilxos: ro.ilxos || lastWk?.ilxos || '',
    ax: [
      texts(hkaiEgrLines(up, d)),
      texts(hkaiDiaLines(up, d, cadreDiaBare(s, d, officer))),
      texts(hkaiSoldierLeaveLines(up, d, officer)),
      texts(hkaiPunLines(up, d, cadrePunBare(s, d, officer))),
      [],
    ],
    op: [
      texts(hkaiEgrLines(down, d)),
      texts(hkaiDiaLines(down, d, cadreDiaBare(s, d, nco))),
      texts(hkaiSoldierLeaveLines(down, d, nco)),
      texts(hkaiPunLines(down, d, cadrePunBare(s, d, nco))),
      [],
    ],
    t2: last?.t2 || '',
    t3: last?.t3 || '',
  };
}
/** The order that was issued (as it was issued), otherwise the automatic one. */
export const hdDocOf = (s: AppState, d: ISODate): HdDoc => s.hd?.[d] || hdAuto(s, d);
/**
 * The fields of an order the app could not fill and the user must write: the three organs of the service
 * («ΑΥΔΜ», «Δ/Ν», «ΙΛΧΟΣ / ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ» = `week`, `weekOfficer`). Empty when all three have a text.
 */
export const hdGaps = (doc: Pick<HdDoc, 'aydm' | 'dn' | 'ilxos'>, week = 'ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ'): string[] =>
  [
    ['ΑΥΔΜ', doc.aydm],
    ['Δ/Ν', doc.dn],
    [week, doc.ilxos],
  ].flatMap(([k, v]) => (v?.trim() ? [] : [k]));

// cleaning before saving: CAPITALS, no empty lines, always 5 sections
const clean = (t: unknown) =>
  upper(String(t ?? ''))
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, 4000);
const cleanLines = (x: unknown): string[] => (Array.isArray(x) ? x : []).map(clean).filter(Boolean).slice(0, 60);
/** The order cleaned for saving: CAPITALS, no empty lines, always 5 sections, bounded lengths. */
export const cleanHd = (d: HdDoc): HdDoc => {
  const free = clean(d.free).slice(0, 400);
  // the key exists only when filled: an order with no free line keeps its saved shape and its golden hashes
  return { ...cleanBase(d), ...(free ? { free } : {}) };
};
const cleanBase = (d: HdDoc): HdDoc => ({
  aydm: clean(d.aydm).slice(0, 160),
  dn: clean(d.dn).slice(0, 160),
  ilxos: clean(d.ilxos).slice(0, 160),
  ax: Array.from({ length: 5 }, (_, i) => cleanLines(d.ax?.[i])),
  op: Array.from({ length: 5 }, (_, i) => cleanLines(d.op?.[i])),
  t2: upper(String(d.t2 ?? ''))
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, 4000),
  t3: upper(String(d.t3 ?? ''))
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, 4000),
});

/**
 * The word of the free line of the commander in an own Word. No space in it: the reader of `{…}` words stops at spaces.
 * @decision Michael (PR 2.26): the line is written on the paper only when filled.
 */
export const FREE_TAG = 'ΕΛΕΥΘΕΡΗ_ΓΡΑΜΜΗ';
/** The {…} tags of the Word template; several lines are joined with \n and become paragraphs. */
export const HD_TAGS = [
  'ΜΟΝΑΔΑ',
  'ΙΛΗΣ',
  'ΗΜΕΡΟΜΗΝΙΑ',
  'ΑΥΔΜ',
  'ΔΝ',
  'ΙΛΧΟΣ',
  'ΑΞ1',
  'ΑΞ2',
  'ΑΞ3',
  'ΑΞ4',
  'ΑΞ5',
  'ΟΠ1',
  'ΟΠ2',
  'ΟΠ3',
  'ΟΠ4',
  'ΟΠ5',
  'ΤΜΗΜΑ2',
  'ΤΜΗΜΑ3',
  'ΥΠΟΓΡΑΦΗ',
];
/** The words an own Word may hold, as «{ΗΜΕΡΟΜΗΝΙΑ}, {ΑΥΔΜ}, …»: the tags of `HD_TAGS`, the header place and the free line. */
export const hdWordsList = (): string => [...HD_TAGS, 'ΚΕΦΑΛΙΔΑ', FREE_TAG].map((w) => '{' + w + '}').join(', ');
const or0 = (t: string) => t.trim() || 'Ø';
/** The signature lines: «- Ο -», post, name (whatever is set in Settings › Υπογραφές). */
export const hdSigLines = (st: Pick<Settings, 'unitKind'>, sigs: Sig[]): string[] =>
  sigsFor(st, sigs).flatMap((x) => [x.art ? '- ' + x.art + ' -' : '', x.title, x.name || ''].filter(Boolean));
/** The place and date of the order as they go into a designed header (the «τόπος και ημερομηνία» item). */
export const hdHeadDate = (st: Pick<Settings, 'place'>, d: ISODate) => (st.place ? st.place + ', ' : '') + hdDate(d);
/** The value of every tag of the Word template for day `d` (`Ø` for an empty value). */
export function hdTags(
  st: Pick<Settings, 'unit' | 'unitName' | 'unitKind'>,
  d: ISODate,
  doc: HdDoc,
  sigs: Sig[],
): Record<string, string> {
  const x = cleanHd(doc);
  const t: Record<string, string> = {
    ΜΟΝΑΔΑ: st.unit
      .map((u) => upper(u))
      .filter(Boolean)
      .join('/'),
    ΙΛΗΣ: upper(st.unitName || ''),
    ΗΜΕΡΟΜΗΝΙΑ: hdDate(d),
    ΑΥΔΜ: or0(x.aydm),
    ΔΝ: or0(x.dn),
    ΙΛΧΟΣ: or0(x.ilxos),
    ΤΜΗΜΑ2: or0(x.t2),
    ΤΜΗΜΑ3: or0(x.t3),
    ΥΠΟΓΡΑΦΗ: hdSigLines(st, sigs).join('\n'),
  };
  if (x.free) t[FREE_TAG] = x.free; // only when filled: the other orders keep the same tags
  // for an own Word template: the place of the header; a designed header replaces it
  t['ΚΕΦΑΛΙΔΑ'] = t['ΜΟΝΑΔΑ'];
  x.ax.forEach((ls, i) => {
    t['ΑΞ' + (i + 1)] = or0(ls.join('\n'));
  });
  x.op.forEach((ls, i) => {
    t['ΟΠ' + (i + 1)] = or0(ls.join('\n'));
  });
  return t;
}

/**
 * The page as HTML, for the preview on screen and for printing without Word. `fs`: letter size in px (everything else
 * is in em). `week`: the title of the officer of the week (`weekOfficer`). The sheet takes the tone of the app's paper (`--paper`: white in the light theme, a soft off-white in the
 * dark one) and is white wherever that variable does not exist, as in a print window.
 * @decision Michael 12/11: the paper is not #fff in the dark theme, it burns the eyes.
 */
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ml = (s: string) => s.split('\n').map(esc).join('<br>');
export function hdPageHtml(
  t: Record<string, string>,
  fs: number,
  head?: HdHeadView | null,
  week = 'ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ',
): string {
  const row = (a: string, b: string) =>
    `<tr><td class="l"></td><td class="a">${a}</td><td class="c">:</td><td class="v">${ml(b)}</td></tr>`;
  const mid = (h: string, cls = '') => `<tr><td class="l"></td><td colspan="3" class="m ${cls}">${h}</td></tr>`;
  const gap = '<tr><td class="l"></td><td colspan="3" class="g"></td></tr>';
  const sec = (k: string) => HD_SECTIONS.map((n, i) => row(i + 1 + '. ' + n, t[k + (i + 1)])).join('');
  return `<div class="hdp" style="font-size:${fs}px"><style>
.hdp{font-family:Arial,Helvetica,sans-serif;color:#000;background:var(--paper,#fff);padding:1.2em 1em;line-height:1.25}.hdp table{border-collapse:collapse;width:100%;table-layout:fixed}
.hdp td{border-bottom:1px dotted #000;padding:.25em .4em;vertical-align:middle}.hdp td.l{width:12%;border-left:1px solid #000;border-right:1px solid #000}.hdp td.a{width:20%}.hdp td.c{width:3%;text-align:center}.hdp td.v{width:65%}
.hdp td.m{text-align:center}.hdp td.u{text-decoration:underline}.hdp td.ul{text-decoration:underline;text-align:left}.hdp td.g{height:1.2em}.hdp tr:last-child td{border-bottom:1px solid #000}
.hdp .top{display:flex;justify-content:space-between;font-weight:700}.hdp h1{font-size:1em;text-align:center;margin:.5em 0 .3em}.hdp .sig{text-align:center;padding-left:40%}
.hdp tr.h td{border:1px solid #000;text-align:center}
</style>${head ? hdHeadHtml(head, fs) : `<div class="top"><span>ΜΟΝΑΔΑ: ${esc(t['ΜΟΝΑΔΑ'])}</span></div>`}<div class="top" style="justify-content:flex-end;font-size:.8em">1ο ΕΓ/68/80</div>
<h1>ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ ΤΗΣ ${esc(t['ΗΜΕΡΟΜΗΝΙΑ'])}</h1><table><colgroup><col style="width:12%"><col style="width:20%"><col style="width:3%"><col></colgroup>
<tr class="h"><td class="l" style="width:12%;border-bottom:1px solid #000">ΣΥΝΟΠΤΙΚΗ ΠΕΡΙΓΡΑΦΗ</td><td colspan="3" style="border-bottom:1px solid #000">ΑΝΑΛΥΤΙΚΗ ΠΕΡΙΓΡΑΦΗ</td></tr>
${mid('ΤΜΗΜΑ 1°', 'u')}${mid('1° ΓΡΑΦΕΙΟ - ΣΤΡΑΤΟΛΟΓΙΑ', 'u')}${mid('ΟΡΓΑΝΑ ΥΠΗΡΕΣΙΑΣ', 'ul')}
${row('ΑΥΔΜ', t['ΑΥΔΜ'])}${row('Δ/Ν ' + esc(t['ΙΛΗΣ']), t['ΔΝ'])}${row(week, t['ΙΛΧΟΣ'])}${gap}
${mid('ΜΕΤΑΒΟΛΕΣ ΑΞΙΩΜΑΤΙΚΩΝ', 'ul')}${sec('ΑΞ')}${gap}${mid('ΜΕΤΑΒΟΛΕΣ ΟΠΛΙΤΩΝ', 'ul')}${sec('ΟΠ')}${t[FREE_TAG] ? mid(ml(t[FREE_TAG])) : ''}${gap}
${mid('ΤΜΗΜΑ 2°', 'u')}${mid('4° ΓΡΑΦΕΙΟ', 'u')}${mid('ΚΑΤΑΛΟΓΙΣΜΟΣ ΔΗΜΟΣΙΟΥ ΥΛΙΚΟΥ ΣΕ ΒΑΡΟΣ ΟΠΛΙΤΩΝ', 'u')}${mid(ml(t['ΤΜΗΜΑ2']))}${gap}
${mid('ΤΜΗΜΑ 3°', 'u')}${mid('ΔΙΟΙΚΗΤΙΚΗ ΜΕΡΙΜΝΑ – ΤΡΟΦΟΔΟΣΙΑ', 'u')}${mid('ΜΙΣΘΟΔΟΣΙΑ:', 'u')}${mid(ml(t['ΤΜΗΜΑ3']))}${gap}
<tr><td class="l"></td><td colspan="3" class="m sig">${ml(t['ΥΠΟΓΡΑΦΗ'])}</td></tr></table></div>`;
}
