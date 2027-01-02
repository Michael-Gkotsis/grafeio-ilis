// «Άνοιξε σχέδιο από αρχείο»: the choice of the file, its code and the answers about its services.
//
// Purpose: `useOpenFile` (the steps of the window) and its words (`countsText`, `hereServices`, `sendLabel`).
// Does NOT: read the file or keep the drawing: main does (main/features/camp/move.ts); here only the file name, the code
//   while it is typed and the names of the services.
// Owner layer: renderer/widgets/camp. Why: the window (ui/OpenFileDialog.tsx) stays markup only.
// Covering test: test/camp-open-file.test.ts.
import { useEffect, useState } from 'react';
import { campChoices } from '../../../../core/camp/links';
import type { HereService } from '../../../../core/camp/moveLinks';
import type { Settings } from '../../../../core/model/settings';
import type { CampPeek } from '../../../../shared/ipc/camp';
import { useStore } from '../../../shared/model';
import { CODE_MIN } from './code';
import { serviceSeats } from './draw';

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

/** «2 σχέδια, 9 θέσεις υπηρεσιών». */
export const countsText = (sketches: number, places: number): string =>
  `${count(sketches, 'σχέδιο', 'σχέδια')}, ${count(places, 'θέση υπηρεσίας', 'θέσεις υπηρεσιών')}`;

/** The services of this office as main matches them, with the seats of the soldiers' ones. */
export const hereServices = (settings: Settings): HereService[] =>
  campChoices(settings).map(({ t, id, name }) => ({
    t,
    id,
    name,
    ...(t === 'svc' && { seats: serviceSeats(settings, id).map((p) => p.k) }),
  }));

/** What the import does, said on its button. */
export const sendLabel = (here: CampPeek['here']): string =>
  here === 'open' ? 'Πρόσθεσέ τα στα δικά μου' : 'Άνοιξέ το εδώ';

/** What else happens, when the file becomes the drawing of this office; '' when it is only added. */
export function importNote(here: CampPeek['here']): string {
  if (here === 'open') return '';
  const mine = 'Ο κωδικός του αρχείου γίνεται ο κωδικός σου.';
  return here === 'locked' ? `${mine} Το κλειδωμένο σχέδιο μένει σε ξεχωριστό αρχείο.` : mine;
}

// why: the window is closed or the tab left = main forgets the chosen file and zeroes its key
function useDropOnClose(): void {
  useEffect(() => () => void window.api.campDrop(), []);
}

/**
 * The state of the window.
 * @param onDone gets the id of the first sketch that came from the file
 */
export function useOpenFile(onDone: (firstId: string | undefined) => void) {
  const { state } = useStore();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [peek, setPeek] = useState<CampPeek | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useDropOnClose();
  const run = async <T>(call: () => Promise<T>): Promise<T> => {
    setBusy(true);
    setError('');
    try {
      return await call();
    } finally {
      setBusy(false);
    }
  };
  const pick = async () => {
    const r = await run(() => window.api.campPick());
    if (!r) return;
    setPeek(null);
    setAnswers({});
    setCode('');
    setName(r.ok ? r.name : '');
    if (!r.ok) setError(r.error);
  };
  const missing = !name ? 'Λείπει: το αρχείο' : code.length < CODE_MIN ? 'Λείπει: ο κωδικός του αρχείου' : '';
  const look = async () => {
    if (missing || busy) return;
    const r = await run(() => window.api.campPeek(code, hereServices(state.settings)));
    if (!r.ok) return setError(r.error);
    setCode('');
    setPeek(r);
  };
  const bring = async () => {
    if (!peek) return;
    const r = await run(() => window.api.campImport(answers));
    if (!r.ok) return setError(r.error);
    onDone(r.plans[r.plans.length - peek.sketches]?.id);
  };
  const answer = (key: string, id: string) => setAnswers((old) => ({ ...old, [key]: id || null }));
  return {
    settings: state.settings,
    name,
    code,
    setCode,
    peek,
    answers,
    answer,
    error,
    busy,
    missing,
    pick,
    look,
    bring,
  };
}
