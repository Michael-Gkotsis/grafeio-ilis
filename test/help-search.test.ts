// The search of «Βοήθεια»: a clerk's own words find the right job among the first three.
import { describe, it, expect } from 'vitest';
import { HELP_TASKS } from '../src/renderer/help';
import { plainText, searchTasks, searchWords } from '../src/renderer/help/search';

const jobs = [...HELP_TASKS.values()];
const top = (q: string) =>
  searchTasks(q, jobs)
    .slice(0, 3)
    .map((t) => t.id);

describe('words', () => {
  it('drops accents, the final sigma, the stop words and the endings', () => {
    expect(plainText('Άδειες ΗΚΑΛ ΗΚΑΠ ς')).toBe('αδειεσ ηκαι ηκαι σ');
    expect(searchWords('Πώς να δώσω την άδεια;')).toEqual(['δωσ', 'αδει']);
    expect(searchWords('πως να το')).toEqual([]);
  });
  it('a question with no word that counts has no answer', () => {
    expect(searchTasks('πως να', jobs)).toEqual([]);
    expect(searchTasks('', jobs)).toEqual([]);
  });
  it('a word matches only at the start of a word', () => {
    expect(searchTasks('δειες', jobs)).toEqual([]);
  });
});

describe('real questions', () => {
  it.each([
    ['πως βγάζω εξοδούχους', 'outs-day'],
    ['δώσε άδεια σε στρατιώτη', 'declare-leave'],
    ['γύρισε από άδεια', 'back-from-leave'],
    ['πώς βγαίνει η ΗΚΑΙ', 'hkai-make-day'],
    ['ΗΚΑΛ', 'hkai-make-day'],
    ['ημερήσια διαταγή', 'hd-make'],
    ['αντίγραφο σε usb', 'backup-usb'],
    ['γέμισε τις υπηρεσίες', 'fill-day'],
    ['φέρε στρατιώτες από excel', 'import-roster'],
    ['θάλαμοι', 'rooms-setup'],
    ['ουλαμοί', 'platoons'],
    ['φτιάξε γράφημα', 'analyses-chart'],
    ['πίνακας με όπλα', 'analyses-things'],
    ['τα χαρτιά της μέρας', 'day-papers'],
    ['αναίρεση', 'undo-last'],
    ['πρόσκληση γραφείου', 'org-invite'],
    ['αποθηκεύω την προβολή', 'analyses-save'],
    ['πως δίνω άδεια', 'declare-leave'],
    ['φτιάξε πίνακα', 'analyses-first-view'],
    ['νέα υπηρεσία', 'new-service'],
    ['ανταλλαγή υπηρεσίας', 'swap-duties'],
    ['κάποιος δεν κάνει υπηρεσία', 'who-does'],
    ['στρατιώτης στο νοσοκομείο', 'declare-hospital'],
    ['βάλε ποινή', 'declare-penalty'],
    ['απόλυση ΕΣΣΟ', 'discharge-esso'],
    ['νέος στρατιώτης', 'new-soldier'],
    ['νέο στέλεχος', 'cadre-new'],
    ['χρέωση όπλου', 'assets-assign'],
    ['άλλαξε υπογραφή', 'sigs-settings'],
    ['χάρτης', 'map-services'],
    ['μεγάλα γράμματα', 'size-zoom'],
    ['στείλε στη μονάδα', 'exchange-send'],
    ['δικό μου έντυπο', 'reports-own-excel'],
    ['ενημέρωση εφαρμογής', 'update-now'],
    ['χιλιόμετρα οχήματος', 'vehicles-fuel'],
    ['επαναφορά αντιγράφου', 'backup-restore'],
    ['αργία', 'holidays'],
  ])('«%s» finds %s', (question, id) => {
    expect(top(question)).toContain(id);
  });
});
