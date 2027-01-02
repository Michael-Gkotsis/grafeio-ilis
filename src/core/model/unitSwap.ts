// The list and the result of the switch Ίλη ↔ Λόχος: every stored text that still says the old unit.
//
// Purpose: `unitSwap(state, to)` walks the texts the user stored (header lines of the unit, ΗΚΑΙ head, titles of the
//   signatures of every paper, the document headers, titles of the own Έντυπα, cadre roles), changes each with
//   `kindText` and gives both the changed state parts and the list «old → new» for the dialog.
// Does NOT: change the unit kind itself, write a file, touch names of people or fixed words of the app's writers.
// Owner layer: core/model (pure: no fs, no Electron, no React).
// Why: P-208 / P-217 (PR 2.24): the user must see what changes before «Άλλαξέ τα όλα»; the dialog and the command run
//   the SAME function, so the list is what is done. It runs only when the dialog opens or the command runs.
// Covering test: test/pr224-unit-kind.test.ts.
import type { Cadre } from './cadreRecord';
import type { DocHead, HeadItem, HeadZones } from './docHead';
import type { Sig, SigForm } from './documents';
import type { Settings } from './settings';
import { kindText } from './unitWords';
import type { UnitKind } from './unit';

/** One line of the list: where the text is, and the text before and after. */
export interface SwapChange {
  where: string;
  from: string;
  to: string;
}

/** The result: the settings and cadre with the texts changed, and the list of changes (empty = nothing says the old unit). */
export interface SwapResult {
  settings: Settings;
  cadreList: Cadre[];
  changes: SwapChange[];
}

const FORM_NAME: Record<SigForm, string> = {
  hkai: 'ΗΚΑΙ',
  froura: 'ΦΡΟΥΡΑ',
  outs: 'Εξοδούχοι',
  check: 'Έλεγχος υπηρεσιών',
  roster: 'Δυναμολόγιο',
  cadre: 'Στελέχη',
  weapons: 'Οπλισμός',
  imer: 'Ημερολόγιο κωλυομένων',
  hd: 'Ημερήσια Διαταγή',
  cadreLeave: 'Άδειες στελεχών',
  cadrePlan: 'Πλάνο αδειών στελεχών',
  cadreDuty: 'Υπηρεσίες στελεχών',
  dutyTotals: 'Έλεγχος υπηρεσιών περιόδου',
  monthCal: 'Ημερολόγιο μήνα',
  unitSum: 'Σύνολο μονάδας',
  personCard: 'Ατομική καρτέλα',
  roomPlans: 'Κάτοψη θαλάμων',
  weaponPlans: 'Κάτοψη οπλαποθήκης',
  campPlan: 'Σχέδιο στρατοπέδου',
  assets: 'Μητρώο οπλισμού',
  vehicles: 'Οχήματα',
  reports: 'Έντυπα',
};

/** Where `swapText` writes the changes it finds. */
type Sink = { to: UnitKind; from?: UnitKind; changes: SwapChange[] };

function swapText(sink: Sink, where: string, text: string): string {
  const next = kindText(text, sink.to, sink.from);
  if (next !== text) sink.changes.push({ where, from: text, to: next });
  return next;
}

const swapSigs = (sink: Sink, where: string, sigs: Sig[]): Sig[] =>
  sigs.map((g, i) => {
    const title = swapText(sink, where + ', υπογραφή ' + (i + 1), g.title);
    return title === g.title ? g : { ...g, title };
  });

function swapItem(sink: Sink, where: string, item: HeadItem): HeadItem {
  if (item.k !== 'text') return item;
  const t = swapText(sink, where, item.t);
  return t === item.t ? item : { ...item, t };
}

function swapHead(sink: Sink, h: DocHead): DocHead {
  const where = 'Επικεφαλίδα «' + h.name + '»';
  const z = h.z.map((box) => box.map((it) => swapItem(sink, where, it))) as HeadZones;
  const changed = z.some((box, i) => box.some((it, j) => it !== h.z[i]?.[j]));
  return changed ? { ...h, z } : h;
}

function swapSigMap(sink: Sink, sigs: NonNullable<Settings['sigs']>): NonNullable<Settings['sigs']> {
  const out: NonNullable<Settings['sigs']> = {};
  for (const form of Object.keys(sigs) as SigForm[]) {
    const list = sigs[form];
    if (list) out[form] = swapSigs(sink, 'Υπογραφές ' + FORM_NAME[form], list);
  }
  return out;
}

/**
 * The settings and the cadre with every stored text of the old unit changed to the kind `to`.
 * @param settings - the settings (the one the user has now; the unit kind is NOT changed here)
 * @param cadreList - the cadre members (only `role` can change)
 * @param to - the unit kind the texts follow
 * @param from - the kind the texts are in now, when it is another kind than `to` (the switch of the unit kind knows it;
 *   needed to leave a πυροβολαρχία, whose words are not read without it)
 * @returns new objects for what changed and the same objects for what did not; `changes` lists every change in the
 *   order the dialog shows it
 */
export function unitSwap(settings: Settings, cadreList: Cadre[], to: UnitKind, from?: UnitKind): SwapResult {
  const sink: Sink = { to, from: from === to ? undefined : from, changes: [] };
  const next: Settings = { ...settings };
  next.unit = settings.unit.map((u, i) => swapText(sink, 'Κεφαλίδα μονάδας, γραμμή ' + (i + 1), u)) as Settings['unit'];
  next.unitName = swapText(sink, 'Μονάδα στον τίτλο', settings.unitName);
  if (settings.hkai?.head)
    next.hkai = {
      ...settings.hkai,
      head: settings.hkai.head.map((l, i) => swapText(sink, 'Κεφαλίδα ΗΚΑΙ, γραμμή ' + (i + 1), l)),
    };
  if (settings.sigs) next.sigs = swapSigMap(sink, settings.sigs);
  if (settings.outsSigs2) next.outsSigs2 = swapSigs(sink, 'Υπογραφές Εξοδούχοι, σελίδα 2', settings.outsSigs2);
  if (settings.heads) next.heads = settings.heads.map((h) => swapHead(sink, h));
  if (settings.reports)
    next.reports = settings.reports.map((r) => {
      const title = r.title ? swapText(sink, 'Έντυπο «' + r.name + '», τίτλος', r.title) : r.title;
      const sigs = r.sigs ? swapSigs(sink, 'Έντυπο «' + r.name + '»', r.sigs) : r.sigs;
      const same = title === r.title && (!sigs || sigs.every((g, i) => g === r.sigs?.[i]));
      return same ? r : { ...r, ...(title !== undefined ? { title } : {}), ...(sigs ? { sigs } : {}) };
    });
  const cadre = cadreList.map((c) => {
    const role = c.role ? swapText(sink, 'Στέλεχος ' + c.last + ', ρόλος', c.role) : c.role;
    return role === c.role ? c : { ...c, role };
  });
  return { settings: next, cadreList: cadre, changes: sink.changes };
}
