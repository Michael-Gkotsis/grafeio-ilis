// Made-up names and the seeded random numbers of the sample data.
//
// Purpose: `makeRandom` (the same seed gives the same office), the name lists and `feminine`.
// Does NOT: hold anything real: every name is invented from common Greek names.
// Owner layer: scripts (dev tool only).
// Why: each office gets other people, but a second run of the same office gives the same ones.
// Covering test: test/dev-offices-sample.test.ts.

/** Deterministic random numbers. */
export interface Random {
  next(): number;
  int(n: number): number;
  pick<T>(list: readonly T[]): T;
  digits(n: number): string;
}

/** A linear generator, seeded by the office slot. */
export function makeRandom(seed: number): Random {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
  const int = (n: number): number => Math.floor(next() * n);
  return {
    next,
    int,
    pick: <T>(list: readonly T[]): T => list[int(list.length)],
    digits: (n) => Array.from({ length: n }, () => int(10)).join(''),
  };
}

export const SURNAMES = [
  'ΠΑΠΑΔΟΠΟΥΛΟΣ',
  'ΓΕΩΡΓΙΟΥ',
  'ΝΙΚΟΛΑΟΥ',
  'ΚΩΝΣΤΑΝΤΙΝΙΔΗΣ',
  'ΙΩΑΝΝΟΥ',
  'ΔΗΜΗΤΡΙΟΥ',
  'ΑΘΑΝΑΣΙΟΥ',
  'ΧΡΙΣΤΟΔΟΥΛΟΥ',
  'ΜΙΧΑΗΛΙΔΗΣ',
  'ΑΛΕΞΙΟΥ',
  'ΒΑΣΙΛΕΙΟΥ',
  'ΣΤΑΥΡΟΠΟΥΛΟΣ',
  'ΚΑΡΑΓΙΑΝΝΗΣ',
  'ΠΑΠΑΓΕΩΡΓΙΟΥ',
  'ΜΑΚΡΗΣ',
  'ΘΕΟΔΩΡΟΥ',
  'ΑΝΤΩΝΙΟΥ',
  'ΠΕΤΡΟΠΟΥΛΟΣ',
  'ΣΠΥΡΟΠΟΥΛΟΣ',
  'ΚΟΥΤΣΟΥΚΟΣ',
  'ΛΑΜΠΡΟΠΟΥΛΟΣ',
  'ΤΣΙΜΠΟΥΚΗΣ',
  'ΖΑΦΕΙΡΙΟΥ',
  'ΒΛΑΧΟΣ',
  'ΚΑΛΟΓΕΡΟΠΟΥΛΟΣ',
  'ΜΠΑΚΑΛΗΣ',
  'ΡΑΠΤΗΣ',
  'ΣΑΡΡΗΣ',
  'ΦΩΤΙΟΥ',
  'ΧΑΤΖΗΣ',
  'ΔΗΜΟΠΟΥΛΟΣ',
  'ΕΥΑΓΓΕΛΟΥ',
  'ΚΥΡΙΑΚΟΥ',
  'ΜΑΝΩΛΑΚΗΣ',
  'ΞΕΝΟΣ',
  'ΟΙΚΟΝΟΜΟΥ',
  'ΠΑΝΑΓΙΩΤΟΥ',
  'ΡΗΓΑΣ',
  'ΣΙΔΕΡΗΣ',
  'ΤΡΙΑΝΤΑΦΥΛΛΟΥ',
  'ΦΡΑΓΚΟΣ',
  'ΧΡΥΣΙΚΟΣ',
  'ΨΑΡΡΑΣ',
  'ΑΝΔΡΕΟΥ',
  'ΒΟΥΛΓΑΡΗΣ',
  'ΓΚΙΚΑΣ',
  'ΔΡΑΚΟΣ',
  'ΖΩΗΣ',
  'ΗΛΙΟΠΟΥΛΟΣ',
  'ΘΕΟΧΑΡΗΣ',
  'ΚΑΤΣΑΡΟΣ',
  'ΛΙΑΚΟΣ',
  'ΜΟΣΧΟΣ',
  'ΝΤΟΚΑΣ',
  'ΠΑΠΑΣ',
  'ΣΑΚΕΛΛΑΡΙΟΥ',
  'ΤΖΑΝΕΤΟΣ',
  'ΦΙΛΙΠΠΟΥ',
  'ΧΑΡΑΛΑΜΠΟΥΣ',
  'ΜΑΥΡΙΔΗΣ',
  'ΚΑΡΑΜΑΝΛΗΣ',
  'ΣΤΕΦΑΝΟΥ',
  'ΔΙΑΜΑΝΤΗΣ',
  'ΜΠΟΥΡΑΣ',
  'ΚΟΝΤΟΣ',
  'ΛΑΖΑΡΙΔΗΣ',
  'ΠΑΠΑΔΑΚΗΣ',
  'ΓΙΑΝΝΑΚΟΠΟΥΛΟΣ',
  'ΑΝΤΩΝΟΠΟΥΛΟΣ',
  'ΡΟΥΣΣΟΣ',
  'ΚΑΤΣΙΚΑΣ',
  'ΜΑΝΟΣ',
  'ΣΑΒΒΙΔΗΣ',
  'ΖΑΧΑΡΙΟΥ',
  'ΠΑΝΟΥ',
  'ΤΣΑΚΙΡΗΣ',
  'ΚΟΥΡΗΣ',
  'ΒΑΡΣΑΜΗΣ',
  'ΜΗΤΣΟΠΟΥΛΟΣ',
  'ΚΑΛΛΕΡΓΗΣ',
  'ΜΠΕΗΣ',
  'ΧΑΤΖΗΓΕΩΡΓΙΟΥ',
];

export const MALE_NAMES = [
  'ΓΕΩΡΓΙΟΣ',
  'ΙΩΑΝΝΗΣ',
  'ΚΩΝΣΤΑΝΤΙΝΟΣ',
  'ΔΗΜΗΤΡΙΟΣ',
  'ΝΙΚΟΛΑΟΣ',
  'ΠΑΝΑΓΙΩΤΗΣ',
  'ΒΑΣΙΛΕΙΟΣ',
  'ΧΡΗΣΤΟΣ',
  'ΑΘΑΝΑΣΙΟΣ',
  'ΜΙΧΑΗΛ',
  'ΕΥΑΓΓΕΛΟΣ',
  'ΣΠΥΡΙΔΩΝ',
  'ΑΝΤΩΝΙΟΣ',
  'ΑΝΑΣΤΑΣΙΟΣ',
  'ΘΕΟΔΩΡΟΣ',
  'ΑΝΔΡΕΑΣ',
  'ΧΑΡΑΛΑΜΠΟΣ',
  'ΑΛΕΞΑΝΔΡΟΣ',
  'ΕΜΜΑΝΟΥΗΛ',
  'ΗΛΙΑΣ',
  'ΣΤΑΥΡΟΣ',
  'ΣΩΤΗΡΙΟΣ',
  'ΣΤΥΛΙΑΝΟΣ',
  'ΠΕΤΡΟΣ',
  'ΑΠΟΣΤΟΛΟΣ',
  'ΦΩΤΙΟΣ',
  'ΘΩΜΑΣ',
  'ΛΕΩΝΙΔΑΣ',
  'ΑΡΙΣΤΕΙΔΗΣ',
  'ΜΑΡΙΟΣ',
];

export const FEMALE_NAMES = [
  'ΜΑΡΙΑ',
  'ΕΛΕΝΗ',
  'ΑΙΚΑΤΕΡΙΝΗ',
  'ΒΑΣΙΛΙΚΗ',
  'ΣΟΦΙΑ',
  'ΑΓΓΕΛΙΚΗ',
  'ΔΗΜΗΤΡΑ',
  'ΓΕΩΡΓΙΑ',
  'ΙΩΑΝΝΑ',
  'ΚΩΝΣΤΑΝΤΙΝΑ',
];

/** The woman's form of a surname: -ΟΣ → -ΟΥ, -ΗΣ → -Η, -ΑΣ → -Α; -ΟΥ and the rest stay. */
export const feminine = (surname: string): string =>
  surname.replace(/ΟΣ$/, 'ΟΥ').replace(/ΗΣ$/, 'Η').replace(/ΑΣ$/, 'Α');
