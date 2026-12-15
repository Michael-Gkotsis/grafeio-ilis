// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step E (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 4.4): the rules of «Στήλες». The list
// «+ Πρόσθεσε στήλη» has every field of every kind in exactly one named group; a column row says what it shows in
// words; the open column is found on the paper by the headings of its table.
import { describe, expect, it } from 'vitest';
import { FIELDS, REP_KINDS, type BuildCol, type BuildOpts, type RepKind } from '../src/shared/reports';
import { MAX_COLS, addedText, colGroups, colLetter, colShows, colsCount, fieldHint, fieldName, headsOf, paperCol, paperColAt, paperQuery, widthWord, type PaperCell } from '../src/renderer/pages/reports/model/colRows';

const KINDS = REP_KINDS.map(k => k.id) as RepKind[];
const col = (f: string, h = '', w: BuildCol['w'] = 'auto', text?: string): BuildCol => ({ f, h, w, ...(text ? { text } : {}) });

describe('«+ Πρόσθεσε στήλη»: τα πεδία σε ομάδες', () => {
  it('κάθε πεδίο κάθε είδους είναι σε ακριβώς μία ομάδα με όνομα (κανένα δεν χάνεται)', () => {
    for (const kind of KINDS) {
      const groups = colGroups(kind);
      const keys = groups.flatMap(g => g.fields.map(f => f.k));
      expect([...keys].sort(), kind).toEqual(FIELDS[kind].map(f => f.k).sort());
      expect(groups.every(g => g.title.length > 3 && g.fields.length > 0), kind).toBe(true);
    }
  });
  it('οι στρατιώτες έχουν τις 5 ομάδες του σχεδίου, με αυτή τη σειρά', () => {
    expect(colGroups('people').map(g => g.title)).toEqual(['Ποιος είναι', 'Επικοινωνία και προσωπικά', 'Τι κάνει τη μέρα', 'Οπλισμός', 'Για γράψιμο με το χέρι']);
    const by = Object.fromEntries(colGroups('people').map(g => [g.title, g.fields.map(f => f.k)]));
    expect(by['Επικοινωνία και προσωπικά']).toEqual(expect.arrayContaining(['phone', 'email', 'blood', 'iban', 'amka', 'afm']));
    expect(by['Τι κάνει τη μέρα']).toEqual(expect.arrayContaining(['status', 'smed', 'duty', 'dcode']));
    expect(by['Οπλισμός']).toEqual(['weapon', 'wtype', 'rack', 'wpos']);
    expect(by['Για γράψιμο με το χέρι']).toEqual(['blank', 'text', 'combo']);
  });
  it('ένα είδος με δική του γραμμή έχει πρώτη την ομάδα της: «Η κατάσταση», «Η θέση υπηρεσίας», «Η κίνηση του όπλου»', () => {
    expect(colGroups('status')[0]).toMatchObject({ title: 'Η κατάσταση' });
    expect(colGroups('status')[0].fields.map(f => f.k)).toEqual(expect.arrayContaining(['stype', 'from', 'to', 'days']));
    expect(colGroups('duty')[0].title).toBe('Η θέση υπηρεσίας');
    expect(colGroups('wmove')[0].title).toBe('Η κίνηση του όπλου');
  });
  it('ο «Κενός πίνακας» έχει πρώτες τις δικές του στήλες· ό,τι έχει μόνο ένα στέλεχος το λέει', () => {
    const g = colGroups('blank');
    expect(g[0].title).toBe('Για γράψιμο με το χέρι');
    expect(g[0].fields[0]).toMatchObject({ k: 'col', name: 'Δική μου στήλη' });
    const names = g.flatMap(x => x.fields.map(f => f.name));
    expect(names).toContain('ΑΜ (στελέχους)');
    expect(names).toContain('Ειδικότητα (στελέχους)');
    expect(new Set(names).size).toBe(names.length);
  });
  it('σε κάθε είδος τα ονόματα της λίστας είναι διαφορετικά μεταξύ τους', () => {
    for (const kind of KINDS) {
      const names = colGroups(kind).flatMap(g => g.fields.map(f => f.name));
      expect(new Set(names).size, kind).toBe(names.length);
    }
  });
  it('η αναζήτηση βρίσκει με το όνομα, με το κείμενο της παρένθεσης και με την επικεφαλίδα· κενές ομάδες δεν φαίνονται', () => {
    expect(colGroups('people', 'τηλέφ').flatMap(g => g.fields.map(f => f.k))).toEqual(['phone', 'momPhone', 'dadPhone']);   // PR 2.31: the parents' phones
    expect(colGroups('people', 'ΕΠΟΠ').flatMap(g => g.fields.map(f => f.k))).toEqual(['rank', 'origin']);
    expect(colGroups('people', 'θαλ.').flatMap(g => g.fields.map(f => f.k))).toEqual(['room']);
    expect(colGroups('people', 'όπλο').map(g => g.title)).toEqual(['Οπλισμός']);
    expect(colGroups('people', 'δεν υπάρχει τέτοιο')).toEqual([]);
  });
  it('το όνομα ενός πεδίου είναι το κείμενο πριν την παρένθεση· η παρένθεση είναι η βοήθεια', () => {
    expect(fieldName('people', 'rank')).toBe('Βαθμός');
    expect(fieldHint('people', 'rank')).toBe('με την προέλευση, π.χ. ΕΠΟΠ ΛΧΙΑΣ');
    expect(fieldName('people', 'asm')).toBe('ΑΣΜ');
    expect(fieldHint('people', 'asm')).toBe('');
    expect(fieldName('people', 'blank')).toBe('Κενή στήλη');
    expect(fieldName('people', 'combo')).toBe('Δύο στοιχεία μαζί…');
  });
});

describe('η γραμμή μιας στήλης με λόγια', () => {
  it('λέει τι δείχνει η στήλη: το πεδίο, ή τι γράφει ο χρήστης', () => {
    expect(colShows('people', col('aa'))).toBe('Αύξων αριθμός');
    expect(colShows('people', col('name'))).toBe('Επώνυμο Όνομα');
    expect(colShows('people', col('blank'))).toBe('Κενή στήλη, για γράψιμο με το χέρι');
    expect(colShows('people', col('text', 'ΜΟΝΑΔΑ', 'auto', ' 4η ΙΛΗ '))).toBe('Το ίδιο κείμενο σε κάθε γραμμή: «4η ΙΛΗ»');
    expect(colShows('people', col('text'))).toBe('Δικό σου κείμενο');
    expect(colShows('people', col('combo'))).toBe('Δύο στοιχεία μαζί');
  });
  it('το πλάτος είναι μια λέξη, και το πλήθος μια πρόταση με το όριο', () => {
    expect([widthWord('narrow'), widthWord('auto'), widthWord('wide')]).toEqual(['στενή', 'κανονική', 'φαρδιά']);
    expect(colsCount(1)).toBe('1 στήλη. Χωράνε ως 16.');
    expect(colsCount(6)).toBe('6 στήλες. Χωράνε ως 16.');
    expect(colsCount(MAX_COLS)).toBe('16 στήλες. Δεν χωράει άλλη.');
    expect(addedText('Δικό μου κείμενο…', 7)).toBe('Έβαλες «Δικό μου κείμενο». Τώρα 7 στήλες.');
    expect([colLetter(0), colLetter(3), colLetter(15)]).toEqual(['A', 'D', 'P']);
  });
});

// a paper: a title, the heading row of the first table at row 7 and 3 people, then a second table with other headings
const row = (n: number, texts: string[], from = 0): PaperCell[] => texts.map((t, i) => ({ a: colLetter(from + i) + n, t }));
const PAPER: PaperCell[][] = [
  row(5, ['ΚΑΤΑΣΤΑΣΗ']),
  row(7, ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', '2η ΕΠΙΛΟΓΗ']),
  row(8, ['1', 'ΣΤΡ', 'ΑΛΦΑΣ', '']), row(9, ['2', 'ΣΤΡ', 'ΒΗΤΑΣ', '']), row(10, ['3', 'ΣΤΡ', 'ΓΑΜΜΑΣ', '']),
  row(13, ['Α/Α', 'ΒΑΘΜΟΣ', 'ΑΜ'], 1),
  row(14, ['1', 'ΛΧΙΑΣ', '111'], 1),
];
const OPTS = { cols: [col('aa', 'Α/Α'), col('rank', 'Βαθμός'), col('name', ''), col('blank', '2Η επιλογή')], more: [{ id: 't2', title: '', kind: 'cadre', cols: [col('aa', 'Α/Α'), col('rank', 'ΒΑΘΜΟΣ'), col('am', 'ΑΜ')] }] } as unknown as BuildOpts;

describe('η ανοιχτή στήλη πάνω στο χαρτί', () => {
  it('οι επικεφαλίδες ενός πίνακα είναι όπως τις παίρνει το Excel: κενή επικεφαλίδα = του πεδίου', () => {
    expect(headsOf('people', OPTS.cols)).toEqual(['Α/Α', 'Βαθμός', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', '2Η επιλογή']);
  });
  it('η στήλη βρίσκεται από τις επικεφαλίδες του πίνακα (χωρίς τόνους, κεφαλαία ή μικρά): επικεφαλίδα και οι γραμμές του δείγματος', () => {
    const q = paperQuery(OPTS, 'people', 0, 2, [3, 1])!;
    expect(q).toMatchObject({ nth: 0, i: 2, shown: 3 });
    expect(paperCol(PAPER, q)).toEqual(['C7', 'C8', 'C9', 'C10']);
    expect(paperCol(PAPER, { ...q, i: 3 })).toEqual(['D7', 'D8', 'D9', 'D10']);
  });
  it('ο πίνακας 2 βρίσκεται στη δική του θέση, όπου κι αν τον έβαλε η σελίδα', () => {
    const q = paperQuery(OPTS, 'people', 1, 2, [3, 1])!;
    expect(paperCol(PAPER, q)).toEqual(['D13', 'D14']);
    expect(paperColAt(PAPER, q, 'C14')).toBe(1);
    expect(paperColAt(PAPER, q, 'C9')).toBe(-1);
  });
  it('καμία ανοιχτή στήλη, ή πίνακας που δεν βρέθηκε στο χαρτί: τίποτα δεν σημειώνεται', () => {
    expect(paperCol(PAPER, paperQuery(OPTS, 'people', 0, -1, [3, 1])!)).toEqual([]);
    expect(paperCol(PAPER, { heads: ['Α/Α', 'ΑΛΛΟ'], nth: 0, i: 0, shown: 3 })).toEqual([]);
    expect(paperCol(PAPER, { heads: ['', ''], nth: 0, i: 0, shown: 3 })).toEqual([]);
  });
  it('ένα πάτημα σε κελί του ανοιχτού πίνακα λέει ποια στήλη είναι· έξω από τον πίνακα δεν λέει καμία', () => {
    const q = paperQuery(OPTS, 'people', 0, -1, [3, 1])!;
    expect(paperColAt(PAPER, q, 'B7')).toBe(1);
    expect(paperColAt(PAPER, q, 'D10')).toBe(3);
    expect(paperColAt(PAPER, q, 'A5')).toBe(-1);
    expect(paperColAt(PAPER, q, 'B14')).toBe(-1);
  });
  it('δύο πίνακες με τις ίδιες επικεφαλίδες: ο καθένας βρίσκει τον δικό του· η επικεφαλίδα που επαναλαμβάνεται σε κάθε σελίδα μετρά μία φορά', () => {
    const same = { cols: [col('aa', 'Α/Α'), col('rank', 'ΒΑΘΜΟΣ')], more: [{ id: 't2', title: '', kind: 'people', cols: [col('aa', 'Α/Α'), col('rank', 'ΒΑΘΜΟΣ')] }] } as unknown as BuildOpts;
    const paper = [row(7, ['Α/Α', 'ΒΑΘΜΟΣ']), row(8, ['1', 'ΣΤΡ']), row(7, ['Α/Α', 'ΒΑΘΜΟΣ']), row(9, ['2', 'ΣΤΡ']), row(12, ['Α/Α', 'ΒΑΘΜΟΣ']), row(13, ['1', 'ΔΝΕΑΣ'])];
    expect(paperCol(paper, paperQuery(same, 'people', 0, 1, [2, 1])!)).toEqual(['B7', 'B8', 'B9']);
    expect(paperCol(paper, paperQuery(same, 'people', 1, 1, [2, 1])!)).toEqual(['B12', 'B13']);
  });
  it('πίνακας «χωρίς γραμμή επικεφαλίδων»: το χαρτί δεν σημειώνει στήλη', () => {
    expect(paperQuery({ ...OPTS, nohead: true }, 'people', 0, 1, [3, 1])).toBeNull();
  });
});
