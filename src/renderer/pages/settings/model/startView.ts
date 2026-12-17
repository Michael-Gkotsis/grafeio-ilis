// Pure texts of «Ρυθμίσεις › Αρχή»: «Πρώτα βήματα» (what is set, what is missing) and the settings that change often.
// Purpose: `startSteps` (3 steps with their state) and `OFTEN` (5 quick rows) for `ui/SettingsHome.tsx` and its test.
// Does NOT: render anything, navigate or write a setting.
// Owner layer: renderer/pages/settings. Why: UX v2 step 7, plan section 9: the first page says what is missing.
// Covering test: test/ux-settings-start.test.ts.
import { platoonsOf, roomCfg } from '../../../../shared/domain';
import type { Settings } from '../../../../shared/domain';
import { DEFAULT_SETTINGS } from '../../../../core/model/settings';

/** One step of «Πρώτα βήματα»: `done` false = it is missing and `now` says what is missing. */
export interface StartStep {
  key: string;
  title: string;
  text: string;
  done: boolean;
  now: string;
  /** `now` is an example nobody saved (the values of a new app): the row shows it grey with the word «Παράδειγμα». */
  example?: boolean;
  /** The section it opens (`tab` route key). */
  tab: string;
}

/** True when the stored unit texts are not the example values a new app starts with. */
const unitChanged = (st: Pick<Settings, 'unitName' | 'place' | 'unit'>): boolean =>
  st.unitName !== DEFAULT_SETTINGS.unitName ||
  st.place !== DEFAULT_SETTINGS.place ||
  (st.unit || []).some((line, i) => line !== DEFAULT_SETTINGS.unit[i]);

/**
 * The three first steps (PR 2.28, P-003: a step shows ✓ only after the user saved it, never because of the example values of
 * a new app). «Μονάδα»: the card was saved (`unitSaved`), or the texts differ from the example (an older unit that set it up
 * before this mark); «Θάλαμοι»: `settings.rooms` exists (it is written only by the card); «Δυναμολόγιο»: a bound file.
 * @param soldiers - soldiers in the strength: with some, the roster step is done with or without a linked Excel (M3)
 * @param inUse - the app already holds soldiers: an office in use counts the unit and the rooms as set up, so an update never
 *   shows its saved values as an example (the company walk of 15/12 found this on an office that kept the example name).
 */
export function startSteps(
  st: Pick<Settings, 'unitName' | 'place' | 'unit' | 'unitSaved' | 'rooms' | 'sources'>,
  inUse = false,
  soldiers = 0,
): StartStep[] {
  const unit = [st.unitName, st.place].map((x) => (x || '').trim()).filter(Boolean);
  const unitDone = unit.length === 2 && (inUse || !!st.unitSaved || unitChanged(st));
  const rooms = roomCfg(st);
  const platoons = platoonsOf(st).length;
  const roomsDone = inUse || !!st.rooms;
  const roster = st.sources?.people;
  return [
    {
      key: 'unit',
      title: 'Η μονάδα μου',
      text: 'Το όνομα και ο τόπος γράφονται στα χαρτιά.',
      done: unitDone,
      now: unit.length === 2 ? unit.join(' · ') : 'Λείπει το όνομα ή ο τόπος της μονάδας',
      ...(unit.length === 2 && !unitDone ? { example: true } : {}),
      tab: 'unit',
    },
    {
      key: 'rooms',
      title: 'Θάλαμοι και ουλαμοί',
      text: 'Από αυτούς βγαίνουν οι εξοδούχοι και οι υπηρεσίες ανά θάλαμο.',
      done: roomsDone,
      now:
        (rooms.n === 0 ? 'Χωρίς θαλάμους' : `${rooms.n} θάλαμοι`) +
        ` · ${platoons} ${platoons === 1 ? 'ουλαμός' : 'ουλαμοί'}`,
      ...(roomsDone ? {} : { example: true }),
      tab: 'rooms',
    },
    {
      key: 'import',
      title: 'Το Δυναμολόγιο από Excel',
      text: 'Φέρνεις τους στρατιώτες από το Excel που έχεις ήδη.',
      done: !!roster || soldiers > 0,
      now: roster
        ? 'Έχει δεθεί αρχείο Excel'
        : soldiers > 0
          ? soldiers + (soldiers === 1 ? ' στρατιώτης' : ' στρατιώτες') + ' στη δύναμη. Μπορείς να συνδέσεις και Excel…'
          : 'Δεν έχεις φέρει ακόμα Δυναμολόγιο από Excel',
      tab: 'import',
    },
  ];
}

/** A setting that changes often: where it goes and the sentence. */
export interface OftenRow {
  key: string;
  title: string;
  text: string;
  /** A section of this screen, or (PA.6b) a place inside another screen: the duty setup lives in Υπηρεσίες now. */
  go: { tab: string } | { view: string; params: Record<string, string> };
}

/** The settings people change most, and «ΕΣΣΟ» (a new series starts there). */
export const OFTEN: OftenRow[] = [
  {
    key: 'hol',
    title: 'Αργίες',
    text: 'Ποιες μέρες μετρούν ως αργία για τη μονάδα.',
    go: { view: 'guard', params: { gopen: 'hol' } },
  },
  {
    key: 'blocks',
    title: 'Οι υπηρεσίες της μονάδας',
    text: 'Ποιες υπηρεσίες υπάρχουν και πόσες θέσεις έχουν.',
    go: { view: 'guard', params: { gopen: 'blocks' } },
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
