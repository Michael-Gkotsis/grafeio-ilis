// The words of a backup in the list, of the restore question and of the note on «Σήμερα».
// Purpose: `plainLabel`, `backupWhen`, `restoreQuestion` and `restoredNote`, pure functions of a backup and its plan.
// Does NOT: render anything or call the main process (useRestore.ts does).
// Owner layer: renderer/features/restore-backup. Why: the list in Ρυθμίσεις, the welcome card and the note on «Σήμερα»
//   say the same things in the same words (P-222, P-225).
// @decision Michael 7/12 (sim fixes round 3, section 4): the list shows the day and the hour («Πέμ 21/01 07:51») and plain
//   words for the label; the file names stay as they are.
// Covering test: test/backups-restore.test.ts.
import type { RestoredFrom, RestorePlan } from '../../../../shared/api';
import { dm, dow } from '../../../../shared/dates';

/** The label of a backup file in plain words; a label the app does not know stays as it is. */
export function plainLabel(label: string): string {
  if (label === 'ημερήσιο') return 'αυτόματο της μέρας';
  if (label === 'πριν-επαναφορά') return 'κρατήθηκε πριν την επαναφορά';
  if (label.startsWith('από-αρχείο')) return 'φέρθηκε από USB';
  if (label === 'usb') return 'αντίγραφο σε USB';
  if (label === 'χειροκίνητο') return 'με το χέρι';
  return label;
}

/** «Πέμ 21/01 07:51»; without an hour (an old file name) «Πέμ 21/01». */
export const backupWhen = (b: { day: string; time?: string }): string =>
  dow(b.day) + ' ' + dm(b.day) + (b.time ? ' ' + b.time : '');

/** The subtitle of the restore dialog: the day, the hour and the plain label. */
export const restoreSubtitle = (b: { day: string; time?: string; label: string }): string =>
  backupWhen(b) + ' · ' + plainLabel(b.label);

const count = (n: number, one: string, many: string) => n + ' ' + (n === 1 ? one : many);

/**
 * The question of the restore dialog.
 * @param plan what the restore loses; null when main could not tell (the sentence then says only that what came after is lost)
 */
export function restoreQuestion(b: { day: string; time?: string }, plan: RestorePlan | null): string {
  const lost = !plan
    ? 'Ό,τι έγινε μετά χάνεται.'
    : plan.actions
      ? 'Θα χαθούν ' + count(plan.days, 'μέρα', 'μέρες') + ' και ' + count(plan.actions, 'ενέργεια', 'ενέργειες') + '.'
      : 'Δεν χάνεται καμία ενέργεια.';
  return (
    'Επαναφορά στο αντίγραφο της ' +
    backupWhen(b) +
    '; ' +
    lost +
    ' Η τωρινή κατάσταση κρατιέται πρώτα, για να γυρίσεις πίσω.'
  );
}

/** The note on «Σήμερα» after a restore. */
export const restoredNote = (r: Pick<RestoredFrom, 'day' | 'time'>): string =>
  'Τα δεδομένα είναι από το αντίγραφο της ' + backupWhen(r) + '. Τα χαρτιά της σήμερα δεν ξαναγράφτηκαν μόνα τους.';
