// Pure texts of «Ρυθμίσεις › Αρχή»: «Πρώτα βήματα» (what is set, what is missing) and the settings that change often.
// Purpose: `startSteps` (3 steps with their state) and `OFTEN` (5 quick rows) for `ui/SettingsHome.tsx` and its test.
// Does NOT: render anything, navigate or write a setting.
// Owner layer: renderer/pages/settings. Why: UX v2 step 7, plan section 9: the first page says what is missing.
// Covering test: test/ux-settings-start.test.ts.
import { platoonsOf, roomCfg } from '../../../../shared/domain';
import type { Settings } from '../../../../shared/domain';

/** One step of «Πρώτα βήματα»: `done` false = it is missing and `now` says what is missing. */
export interface StartStep {
  key: string;
  title: string;
  text: string;
  done: boolean;
  now: string;
  /** The section it opens (`tab` route key). */
  tab: string;
}

/** The three first steps. «Μονάδα»: a name and a place; «Θάλαμοι»: always set (defaults); «Δυναμολόγιο»: a bound file. */
export function startSteps(st: Pick<Settings, 'unitName' | 'place' | 'rooms' | 'sources'>): StartStep[] {
  const unit = [st.unitName, st.place].map((x) => (x || '').trim()).filter(Boolean);
  const rooms = roomCfg(st);
  const platoons = platoonsOf(st).length;
  const roster = st.sources?.people;
  return [
    {
      key: 'unit',
      title: 'Η μονάδα μου',
      text: 'Το όνομα και ο τόπος γράφονται στα χαρτιά.',
      done: unit.length === 2,
      now: unit.length === 2 ? unit.join(' · ') : 'Λείπει το όνομα ή ο τόπος της μονάδας',
      tab: 'unit',
    },
    {
      key: 'rooms',
      title: 'Θάλαμοι και ουλαμοί',
      text: 'Από αυτούς βγαίνουν οι εξοδούχοι και οι υπηρεσίες ανά θάλαμο.',
      done: true,
      now:
        (rooms.n === 0 ? 'Χωρίς θαλάμους' : `${rooms.n} θάλαμοι`) +
        ` · ${platoons} ${platoons === 1 ? 'ουλαμός' : 'ουλαμοί'}`,
      tab: 'rooms',
    },
    {
      key: 'import',
      title: 'Το Δυναμολόγιο από Excel',
      text: 'Φέρνεις τους στρατιώτες από το Excel που έχεις ήδη.',
      done: !!roster,
      now: roster ? 'Έχει δεθεί αρχείο Excel' : 'Δεν έχεις φέρει ακόμα Δυναμολόγιο από Excel',
      tab: 'import',
    },
  ];
}

/** A setting that changes often: where it goes and the sentence. */
export interface OftenRow {
  key: string;
  title: string;
  text: string;
  go: { tab: string; dsub?: string };
}

/** The settings people change most, and «ΕΣΣΟ» (a new series starts there). */
export const OFTEN: OftenRow[] = [
  {
    key: 'hol',
    title: 'Αργίες',
    text: 'Ποιες μέρες μετρούν ως αργία για τη μονάδα.',
    go: { tab: 'duty', dsub: 'hol' },
  },
  {
    key: 'blocks',
    title: 'Οι υπηρεσίες της μονάδας',
    text: 'Ποιες υπηρεσίες υπάρχουν και πόσες θέσεις έχουν.',
    go: { tab: 'duty', dsub: 'blocks' },
  },
  { key: 'look', title: 'Εμφάνιση', text: 'Χρώματα, μέγεθος οθόνης και μενού.', go: { tab: 'look' } },
  {
    key: 'backup',
    title: 'Αντίγραφα ασφαλείας',
    text: 'Πότε και πού κρατά αντίγραφο η εφαρμογή.',
    go: { tab: 'backup' },
  },
  // P-249 e: a new series starts here; before this it was found only through the search
  { key: 'esso', title: 'ΕΣΣΟ', text: 'Νέα ΕΣΣΟ, διόρθωση και επαναφορά της προηγούμενης.', go: { tab: 'esso' } },
];
