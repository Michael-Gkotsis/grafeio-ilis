// Actions of the «Υπηρεσίες» card for deleted and hidden things (Michael, 1/12).
// Purpose: `blockActions`: «Κρύψε» ΣΒΕΝ/ΣΠΕΝ and back, «Επαναφορά» of a deleted service, the delete of a service or
//   of the Λ/Υ or Δ/Υ alone (after the dialog).
// Does NOT: hold React state or draw anything (model/useBlocks.ts holds the dialog state, ui/sections/BlockExtras.tsx
//   draws).
// Owner layer: renderer/pages/settings. Why: keeps useBlocks.ts small; the commands are `hidePhase`, `restoreBlock`,
//   `delBlock` in core/commands/handlers/blockDelete.ts.
// Covering test: test/delete-service.test.ts (commands), test/settings-blocks-view.test.ts.
import { PHASE_NAME, blocksOf, type Phase, type Settings } from '../../../../../shared/domain';
import type { useStore } from '../../../../shared/model';
import type { useToast } from '../../../../shared/ui';
import { goneRows, type GoneRow } from './blocksView';
import type { Command } from '../../../../../shared/commands';

/** The service the delete dialog asks about: a block, or (with `k`) the Λ/Υ or Δ/Υ alone. */
export interface DelAsk {
  id: string;
  k?: 'ly' | 'dy';
  name: string;
}
type Run = ReturnType<typeof useStore>['run'];
type ToastFn = ReturnType<typeof useToast>;

/**
 * The delete, hide and restore actions of the card. Not a hook: it only builds functions from what useBlocks has.
 * @returns `hide(id, on)`, `restore(row)`, `delBlock(ask)`, the hidden built-in forms `hiddenPh` and the deleted
 *   services of the shown form `goneList`
 */
export function blockActions(settings: Settings, run: Run, toast: ToastFn, setPick: (p: Phase) => void, phase: Phase) {
  // ΣΒΕΝ/ΣΠΕΝ are not deleted: «Κρύψε» (they stay as the base of the own forms); the «Κρυμμένα σετ υπηρεσιών» line shows them again
  const hide = async (id: 'sven' | 'spen', on: boolean) => {
    if (await run({ t: 'hidePhase', id, hide: on }, false)) {
      if (on) setPick(settings.phase || 'sven');
      toast({ text: 'ΦΡΟΥΡΑ ' + PHASE_NAME[id] + (on ? ': κρύφτηκε από τις λίστες' : ': φαίνεται ξανά') });
    }
  };
  const restore = async (g: GoneRow) => {
    if (await run({ t: 'restoreBlock', phase, id: g.id, k: g.k }, false)) toast({ text: 'Ξαναμπήκε: ' + g.name });
  };
  // PC.4b: a whole service takes the maps of the set with it (`rows: 'drop'`); `keep` = «Κράτα τις γραμμές κενές» =
  // the old «Μένει στο έντυπο» (inactive + keep), nothing is deleted
  const delBlock = async (d: DelAsk, keep = false) => {
    const cmd: Command = keep
      ? { t: 'setBlock', phase, id: d.id, patch: { hidden: true, keep: true } }
      : { t: 'delBlock', phase, id: d.id, k: d.k, ...(d.k ? {} : { rows: 'drop' as const }) };
    if (await run(cmd, false)) toast({ text: (keep ? 'Ανενεργή, μένει στο έντυπο: ' : 'Διαγράφηκε: ') + d.name });
  };
  const hiddenPh = (settings.phasesOff || []) as ('sven' | 'spen')[];
  const goneList = goneRows(blocksOf(settings, phase) || []);
  return { hide, restore, delBlock, hiddenPh, goneList };
}
