// The actions of the Ημερήσια Διαταγή tab: come out as Word or print, start again from the data, pick an own template.
// Purpose: `hdActions`, plain functions (not hooks) over what `useHd` already holds.
// Does NOT: hold any state or call a hook (model/useHd.tsx does).
// Owner layer: renderer/widgets/hd. Why: moved verbatim from screens/hd.ts (Phase 6.0); split from `useHd` to keep it
//   short.
// Covering test: test/screens-main.test.ts, test/hd.test.ts.
import type { ISODate } from '../../../../shared/dates';
import type { HdDoc } from '../../../../shared/hd';
import type { Sig } from '../../../../shared/sigs';
import type { HeadPickState } from '../../../entities/doc-head';
import type { StoreValue } from '../../../shared/model';
import { warnN, type useToast } from '../../../shared/ui';
import { fileWhere } from '../../../shared/lib/folderTail';

/** What the actions need: the day and its document, and the store and toast functions. */
export interface HdActionDeps {
  date: ISODate;
  doc: HdDoc;
  /** The document as it came out before (kept), if any. */
  saved: HdDoc | undefined;
  run: StoreValue['run'];
  undoMark: StoreValue['undoMark'];
  toast: ReturnType<typeof useToast>;
  setEdit: (e: { date: ISODate; doc: HdDoc } | null) => void;
  setBusy: (b: boolean) => void;
  /** The red words of the last Word file that was refused; empty after a good file. */
  setTplErr: (t: string) => void;
  /** This time's header choice (`take` gives it and forgets it). */
  hp: Pick<HeadPickState, 'take'>;
}

/** «Αποθήκευση του έτοιμου…»: says where the app's template went and what to do with it; an error says why. */
async function saveReadyTpl(toast: HdActionDeps['toast']) {
  const r = await window.api.saveHdTpl();
  if (!r) return;
  if (!r.ok) {
    toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
    return;
  }
  toast({
    title: 'Βγήκε ' + fileWhere(r.file),
    text: 'Άλλαξέ το στο Word, αποθήκευσέ το και διάλεξέ το με «Δικό μου πρότυπο Word…».',
  });
}

/**
 * «Βγάλε Word» / «Εκτύπωση» (`go`), «Ξανά από τα δεδομένα» (`again`), «Αποθήκευση του έτοιμου…» (`saveTpl`) and
 * «Δικό μου πρότυπο Word…» (`pickTpl`).
 */
export function hdActions({ date, doc, saved, run, undoMark, toast, setEdit, setBusy, setTplErr, hp }: HdActionDeps) {
  const go = async (print: boolean, over?: Sig[], hid?: string) => {
    setBusy(true);
    try {
      // kept as it came out: it comes out the same even if the data changes
      if (!(await run({ t: 'setHd', date, doc }, false))) return;
      setEdit(null);
      const headId = hid ?? hp.take();
      const r = await window.api.exportHd({
        date,
        doc,
        print,
        ...(over ? { sigs: over } : {}),
        ...(headId ? { headId } : {}),
      });
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (!print) {
        // the name of the file and the folder it went to, with «Φάκελος» like the Excel messages (P-087, P-061)
        toast({
          ...(r.warnings.length
            ? { tone: 'warn' as const, title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings }
            : {}),
          text: 'Βγήκε ' + fileWhere(r.file),
          actions: [{ label: 'Φάκελος', fn: () => window.api.openFolder('output') }],
        });
      } else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
    } finally {
      setBusy(false);
    }
  };
  const again = async () => {
    setEdit(null);
    if (saved && (await run({ t: 'setHd', date, doc: null }, false)))
      toast({ text: 'Ξανά από τα δεδομένα.', actions: [undoMark()] });
  };
  const pickTpl = async () => {
    const r = await window.api.pickHdTpl();
    if (!r) return;
    if (!r.ok) {
      setTplErr(r.error); // shown in the card, and gone after a good file (P-088 c)
      return;
    }
    setTplErr('');
    if (
      await run(
        {
          t: 'setSettings',
          settings: { hdTpl: { file: r.file, name: r.name } },
          text: 'πρότυπο Word Ημερήσιας Διαταγής: ' + r.name,
        },
        false,
      )
    ) {
      const list = (w: string[]) => w.map((x) => '{' + x + '}').join(', ');
      if (!r.known.length)
        toast({
          tone: 'warn',
          title: 'Πρότυπο: ' + r.name,
          text: 'Δεν βρέθηκε καμία λέξη που συμπληρώνει η εφαρμογή.',
        });
      else if (r.unknown.length)
        toast({
          tone: 'warn',
          title: 'Πρότυπο: ' + r.name,
          text:
            'Συμπληρώνει: ' +
            list(r.known.slice(0, 3)) +
            '… (' +
            r.known.length +
            '). Δεν ξέρει: ' +
            list(r.unknown) +
            '. Αυτή η λέξη θα μείνει όπως είναι στο χαρτί.',
        });
      else toast({ text: 'Πρότυπο: ' + r.name });
    }
  };
  return { go, again, pickTpl, saveTpl: () => saveReadyTpl(toast) };
}
