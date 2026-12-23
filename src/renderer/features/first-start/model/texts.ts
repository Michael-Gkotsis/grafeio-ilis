// The Greek words of the wizard: the box of step 3 and the lines of step 7.
//
// Purpose: `kindBox` (what changes with the kind), `checkLines` (one line per answer with the step it jumps to) and `STEP_Q`
//   (the question of each step).
// Does NOT: draw anything or write a setting.
// Owner layer: renderer/features/first-start. Why: PB.1a, mockups A1, A3 and A8; words in one place, tested without a render.
// Covering test: test/pb1-first-start.test.ts.
import type { UnitKind } from '../../../../core/model/unit';
import { hkRowName, UNIT_KINDS } from '../../../../core/model/unit';
import { fnShown } from '../../../shared/lib/functions';
import { shownOf, stepsOf, type StepId, type FirstDraft } from './draft';
import { JOBS } from './jobs';
import { TIER_LEVELS } from './levels';
import { tierOf } from '../../../../core/org';
import { headForms, headMade, papersWord } from './headDraft';
import { roomsOf } from './rooms';

/** One row of «Με «Λόχος» η εφαρμογή γράφει:» */
export interface KindRow {
  label: string;
  text: string;
}

const PAPER: Record<UnitKind, { code: string; full: string; screen: string; all: string }> = {
  ili: { code: 'ΗΚΑΙ', full: 'Ημερήσια Κατάσταση Αναφοράς Ίλης', screen: 'Ίλη', all: 'Όλη η Ίλη' },
  lochos: { code: 'ΗΚΑΛ', full: 'Ημερήσια Κατάσταση Αναφοράς Λόχου', screen: 'Λόχος', all: 'Όλος ο Λόχος' },
  pyr: {
    code: 'ΗΚΑΠ',
    full: 'Ημερήσια Κατάσταση Αναφοράς Πυροβολαρχίας',
    screen: 'Πυροβολαρχία',
    all: 'Όλη η Πυροβολαρχία',
  },
};

/** The paper code of a kind («ΗΚΑΙ» / «ΗΚΑΛ»). */
export const paperCode = (kind: UnitKind): string => PAPER[kind].code;

/** The title of the box under the kind choices. */
export const kindBoxTitle = (kind: UnitKind): string => 'Με «' + PAPER[kind].screen + '» η εφαρμογή γράφει:';

/** What changes with the kind: the paper, the screens, the officer lines of the ΗΚΑΙ / ΗΚΑΛ. */
export function kindBox(kind: UnitKind, hkai = true, cadre = true): KindRow[] {
  const p = PAPER[kind];
  const rows = ['Επίλαρχοι', 'Ίλαρχοι', 'Ανθυπίλαρχοι-Ανθλγοι'].map((k) => hkRowName(k, kind));
  const screens = { label: 'Στις οθόνες', text: '«' + p.screen + '», «' + p.all + '»' };
  if (!hkai) return [screens];
  return [
    { label: 'Το χαρτί της μέρας', text: p.code + ' (' + p.full + ')' },
    screens,
    ...(cadre ? [{ label: 'Γραμμές αξιωματικών', text: rows.join(', ') }] : []),
  ];
}

/** The question at the top of each step. */
export const STEP_Q: Record<StepId, string> = {
  job: 'Καλώς ήρθες. Για ποια δουλειά είναι η εφαρμογή;',
  mode: 'Πώς δουλεύει η μονάδα σας;',
  office: 'Τι γραφείο είναι αυτό;',
  kind: 'Τι μονάδα είστε;',
  name: 'Πώς λέγεται η μονάδα σας;',
  heads: 'Πώς θέλεις την επικεφαλίδα στα χαρτιά;',
  rooms: 'Έχετε θαλάμους;',
  check: 'Έτσι θα στηθεί η εφαρμογή',
};

/** One line of step 7: the answer in words and the step «Άλλαξε» jumps to. */
export interface CheckLine {
  step: StepId;
  title: string;
  text: string;
}

const levelTitle = (d: FirstDraft): string => TIER_LEVELS.find((x) => x.tier === tierOf(d))?.title ?? d.level;

/** The line «Επικεφαλίδα» of step 7. */
function headText(d: FirstDraft): string {
  if (d.heads !== 'own') return 'Όπως σήμερα';
  if (!headMade(d)) return 'Δική σου (τη φτιάχνεις μετά, στις «Επικεφαλίδες εγγράφων»)';
  const n = headForms(d).length;
  return 'Δική σου · ' + (n ? papersWord(n) + ', τα άλλα «Όπως σήμερα»' : 'δεν μπαίνει σε κανένα χαρτί');
}

/** The answers as words (the last step): one line for each step that was asked. */
export function checkLines(d: FirstDraft): CheckLine[] {
  const asked: StepId[] = stepsOf(d).map((s) => s.id);
  return allLines(d).filter((l) => asked.includes(l.step));
}

/** The job line: the set-up of the tile, or the user's own mix. */
const jobText = (d: FirstDraft): string => JOBS.find((j) => j.id === d.job)?.title ?? 'Οι δικές σου λειτουργίες';

function allLines(d: FirstDraft): CheckLine[] {
  const kind = UNIT_KINDS.find((k) => k.id === d.kind)!;
  const rooms = roomsOf(d);
  return [
    { step: 'job', title: 'Δουλειά', text: jobText(d) },
    {
      step: 'mode',
      title: 'Λειτουργία',
      text: d.mode === 'unit' ? 'Μονάδα (συνεχής ροή)' : 'Κέντρο εκπαίδευσης (ΚΕΝ)',
    },
    { step: 'office', title: 'Γραφείο', text: levelTitle(d) },
    {
      step: 'kind',
      title: 'Μονάδα',
      text: kind.label + (fnShown(shownOf(d), 'hkai') ? ' · χαρτί ' + kind.report : ''),
    },
    {
      step: 'name',
      title: 'Όνομα',
      text: [d.unit.filter((x) => x.trim()).join(' / '), d.unitName.trim(), d.place.trim()].filter(Boolean).join(' · '),
    },
    {
      step: 'heads',
      title: 'Επικεφαλίδα',
      text: headText(d),
    },
    {
      step: 'rooms',
      title: 'Θάλαμοι',
      text: rooms.n ? rooms.n + (rooms.n === 1 ? ' θάλαμος' : ' θάλαμοι') : 'Χωρίς θαλάμους',
    },
  ];
}
