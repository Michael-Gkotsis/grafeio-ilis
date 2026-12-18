// The save of «Νέα υπηρεσία» (PC.4a): ONE `addBlock`, then the toast, then the map of the unit's Excel when it was ticked.
// Purpose: `useSaveNew` builds the command (`from` only when asked; `at` only when the clerk moved the service, so an unmoved
//   service is saved exactly as before) and runs it; after a successful save it opens «Χάρτης…» with the copy that waits.
// Does NOT: write the unit's Excel or store a map (Michael, Q17 = «wait»: the user saves the map in its own window).
// Owner layer: renderer/features/duty-blocks. Why: AddBlockDialog is near its size limit.
// Covering test: test/pc4-place-screen.test.ts.
import type { ISODate } from '../../../../shared/dates';
import { blocksOf, phaseName, type Phase, type Settings } from '../../../../shared/domain';
import { useMapOpen, useNav, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import type { BlockFormState } from './useBlockForm';
import type { PlaceState } from './usePlace';
import { addedToastText, likeOf, type BlockF } from './view';

/** The ids of the services of the set `phase`. */
const blockIds = (st: Settings, phase: Phase): string[] => (blocksOf(st, phase) || []).map((b) => b.id);

/** What the save needs from the dialog. */
export interface SaveNewIn {
  form: BlockFormState;
  place: PlaceState;
  phase: Phase;
  /** «Από πότε;» as a day (`''` = missing). */
  from: ISODate | '';
  onClose: () => void;
}

/** The function behind «Προσθήκη». */
export function useSaveNew({ form, place, phase, from, onClose }: SaveNewIn): () => Promise<void> {
  const { state, run } = useStore();
  const toast = useToast();
  const nav = useNav();
  const mapOpen = useMapOpen();
  const { f } = form;
  return async () => {
    const c = form.cmd();
    const cmd =
      c.t === 'addBlock' ? { ...c, ...(from ? { from } : {}), ...(place.at != null ? { at: place.at } : {}) } : c;
    const pending = place.pending(f.name);
    const had = new Set(blockIds(state.settings, phase));
    const next = await run(cmd, false);
    if (!next) return;
    onClose();
    // the new service is the block of the set that was not there before: the map finds it by its id, not by its name
    const id = blockIds(next.settings, phase).find((x) => !had.has(x));
    if (pending && place.paper)
      mapOpen(place.paper.form, { pending: { ...pending, ...(id ? { id: 'blk:' + id } : {}) } });
    const now = phase === (state.settings.phase || 'sven');
    toast({
      text: addedToastText(f, now, phaseName(state.settings, phase), from),
      ...(!f.active ? { actions: [{ label: 'Άνοιξε', fn: () => nav.go('guard', { gopen: 'blocks' }) }] } : {}),
    });
  };
}

/**
 * «Φτιάξε άλλη μία σαν αυτή…»: the same save, then `onAgain` gets the saved form without its name and code.
 * @param why why the service cannot be saved (`''` = it can)
 * @returns `save` and the reason it is closed: the map window of «Στο χαρτί» opens after a save, not together with a new dialog
 */
export function useSaveAgain(
  args: SaveNewIn,
  onAgain: (like: BlockF) => void,
  why: string,
): { save: () => Promise<void>; why: string } {
  const save = useSaveNew({ ...args, onClose: () => onAgain(likeOf(args.form.f)) });
  const wait = args.place.pending(args.form.f.name) ? 'Η υπηρεσία θα ανοίξει το «Χάρτης…». Πρόσθεσέ την πρώτα.' : '';
  return { save, why: why || wait };
}
