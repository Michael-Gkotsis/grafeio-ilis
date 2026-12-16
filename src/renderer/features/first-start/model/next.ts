// «Τι θέλεις να κάνεις μετά;»: the links after «Τέλος».
//
// Purpose: `nextLinks` = the next jobs in a good order, only places that exist today. First «Δική μου επικεφαλίδα» (when the
//   user chose it but did not make it in step 5: PB.1b), then the roster from Excel, the services, the cadre, the ΗΚΑΙ / ΗΚΑΛ screen, and «ΕΣΣΟ» in a training centre.
// Does NOT: open anything (ui/StepNext.tsx calls `nav.go`) or list wizards that do not exist yet (ΗΚΑΛ, services, ΕΣΣΟ: later PRs).
// Owner layer: renderer/features/first-start. Why: PB.1a, mockup A9. The view name `templates` is the screen «Ρυθμίσεις».
// Covering test: test/pb1-first-start.test.ts.
import type { FirstDraft } from './draft';
import { headMade } from './headDraft';
import { paperCode } from './texts';

/** One suggested job: where it goes (`view` + route `params`). */
export interface NextLink {
  key: string;
  title: string;
  text: string;
  button: string;
  view: string;
  params: Record<string, string>;
  first?: true;
}

/** @returns the links in order; the first one has `first` (the box «Πρώτα αυτό») */
export function nextLinks(d: FirstDraft): NextLink[] {
  const own: NextLink[] =
    d.heads === 'own' && !headMade(d)
      ? [
          {
            key: 'heads',
            title: 'Φτιάξε την επικεφαλίδα σου',
            text: 'Κείμενο, εικόνα, τόπος. Τη βλέπεις στα χαρτιά πριν την αποθηκεύσεις.',
            button: 'Επικεφαλίδες εγγράφων ›',
            view: 'templates',
            params: { tab: 'heads' },
          },
        ]
      : [];
  const rest: NextLink[] = [
    {
      key: 'roster',
      title: 'Φέρε τους στρατιώτες',
      text: 'Από το Excel του Δυναμολογίου που έχεις.',
      button: 'Ξεκίνα ›',
      view: 'templates',
      params: { tab: 'import' },
    },
    {
      key: 'guard',
      title: 'Στήσε τις υπηρεσίες',
      text: 'Οι υπηρεσίες της μονάδας και οι θέσεις τους.',
      button: 'Υπηρεσίες ›',
      view: 'guard',
      params: { gopen: 'blocks' },
    },
    {
      key: 'cadre',
      title: 'Βάλε τα στελέχη',
      text: 'Βαθμοί και θέσεις των στελεχών.',
      button: 'Στελέχη ›',
      view: 'cadre',
      params: {},
    },
    {
      key: 'hkai',
      title: 'Δες την ' + paperCode(d.kind),
      text: 'Το χαρτί της μέρας, όπως θα βγει.',
      button: paperCode(d.kind) + ' ›',
      view: 'hkai',
      params: {},
    },
    ...(d.mode === 'centre'
      ? [
          {
            key: 'esso',
            title: 'ΕΣΣΟ',
            text: 'Νέα ΕΣΣΟ, διόρθωση και επαναφορά της προηγούμενης.',
            button: 'Άνοιξε τη ρύθμιση',
            view: 'templates',
            params: { tab: 'esso' },
          },
        ]
      : []),
  ];
  return [...own, ...rest].map((x, i) => (i === 0 ? { ...x, first: true as const } : x));
}
