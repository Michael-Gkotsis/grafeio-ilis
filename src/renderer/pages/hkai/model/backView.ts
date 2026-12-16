// The words and rows of «ΗΚΑΙ › Στήσιμο › Πίσω σελίδα» and «Μπροστά σελίδα» (the lists of parts).
// Purpose: `BACK_ROWS` / `FRONT_ROWS` (the built-in parts in paper order: title, the switch it has, if any), `rowSource` (the
//   sentence of where its lines come from) and `ownSource` (the same for an own part).
// Does NOT: read the state of a day (core/hkai/backPicture.ts) or save (useBackEdit.ts).
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14): each part of the page is one row with its source.
// Covering test: test/pc6c-parts-screen.test.ts.
import { partSrcWords } from '../../../../core/hkai/hkOwnParts';
import { hkStateRows } from '../../../../core/hkai/hkStates';
import type { HkPart, HkSection } from '../../../../core/model/hkaiSettings';
import type { Settings } from '../../../../core/model/settings';
import { blocksOf } from '../../../../core/model/settingsAccess';

/** A built-in part: its id, title on the paper and the switch of `HK_SECTIONS` it has (none = always on). */
export interface PartRowDef {
  id: string;
  title: string;
  sw?: HkSection;
}

/** The parts of the back page of the app's own form, in paper order. */
export const BACK_ROWS: PartRowDef[] = [
  { id: 'egr', title: '1. ΕΓΓΡΑΦΕΣ' },
  { id: 'dia', title: '2. ΔΙΑΓΡΑΦΕΣ' },
  { id: 'lv', title: '3. ΑΔΕΙΕΣ', sw: 'lv' },
  { id: 'pun', title: '4. ΠΟΙΝΕΣ' },
  { id: 'req', title: '5. ΑΙΤΗΣΕΙΣ' },
  { id: 'loi', title: '6. ΛΟΙΠΑ' },
  { id: 'off', title: 'ΑΞΙΩΜΑΤΙΚΟΙ ΥΠΗΡΕΣΙΑΣ' },
  { id: 'nco', title: 'ΥΠΑΞΙΩΜΑΤΙΚΟΙ' },
  { id: 'veh', title: 'ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ', sw: 'veh' },
  { id: 'acc', title: 'ΑΤΥΧΗΜΑΤΑ', sw: 'acc' },
  { id: 'grd', title: 'ΧΟΡΗΓΟΥΜΕΝΕΣ ΦΡΟΥΡΕΣ', sw: 'grd' },
];

/** The parts of the front page. */
export const FRONT_ROWS: PartRowDef[] = [
  { id: 'head', title: 'Επικεφαλίδα' },
  { id: 'title', title: 'Τίτλος και ημερομηνία' },
  { id: 'prov', title: 'Προβλέπονται από τη σύνθεση', sw: 'prov' },
  { id: 'sigs', title: 'Υπογραφές' },
];

const SOURCE: Record<string, string> = {
  egr: 'Άτομα που ήρθαν τη μέρα (πάντα ανοιχτή: είναι το βιβλίο της δύναμης)',
  dia: 'Άτομα που έφυγαν τη μέρα (πάντα ανοιχτή: είναι το βιβλίο της δύναμης)',
  lv: 'Άδειες που αρχίζουν τη μέρα',
  pun: 'Ποινές της μέρας (πάντα ανοιχτή)',
  req: 'Αιτήσεις που εγκρίθηκαν (πάντα ανοιχτή)',
  loi: 'Άγνωστη διαμονή, λιποταξία, αδικαιολόγητη απουσία και το κείμενο της μέρας· από κάτω οι δικές σου ενότητες',
  off: 'Αξιωματικοί με υπηρεσία εντός στρατοπέδου, ή το κείμενο που γράφεις στην ΗΚΑΙ της μέρας',
  nco: 'Λ/Υ, Δ/Υ και οι υπαξιωματικοί υπηρεσίας της μέρας',
  veh: 'Είδος, προβλέπονται, σε κίνηση, προς επισκευή',
  acc: 'Κείμενο της μέρας (αλλιώς μένει το Ø του εντύπου)',
  grd: 'Νυκτοφρουρές και 24ωρες από τις υπηρεσίες της μέρας',
  head: 'Τα κείμενα πάνω αριστερά στην πρώτη σελίδα',
  title: 'Ο τίτλος του εντύπου και η ημερομηνία της μέρας (τα γράφει η εφαρμογή)',
  prov: 'Ένας αριθμός ανά βαθμό, ίδιος κάθε μέρα',
  sigs: 'Οι υπογραφές στο κάτω μέρος του εντύπου',
};

const OFF_SVC = 'Μία γραμμή για κάθε υπηρεσία στελέχους (π.χ. ΑΥΔΜ: …), ή το κείμενο που γράφεις στην ΗΚΑΙ της μέρας';

/** Where the lines of a built-in part come from. The vehicles say whether they follow the register; the officers say which mode is on. */
export const rowSource = (id: string, st: Settings): string => {
  if (id === 'off' && st.hkai?.offFmt?.svc?.length) return OFF_SVC;
  if (id !== 'veh') return SOURCE[id] ?? '';
  return st.hkai?.vehReg ? 'Από το μητρώο οχημάτων' : 'Όπως τα έχεις ορίσει εδώ, ίδια κάθε μέρα';
};

/** Where the lines of an own part come from, in words. */
export function ownSource(part: HkPart, st: Settings): string {
  const names = new Map(hkStateRows(st).map((r) => [r.key, r.name]));
  const svc = new Map(blocksOf(st).map((b) => [b.id, b.name]));
  return partSrcWords(
    part,
    (k) => names.get(k) ?? k,
    (id) => svc.get(id) ?? id,
  );
}
