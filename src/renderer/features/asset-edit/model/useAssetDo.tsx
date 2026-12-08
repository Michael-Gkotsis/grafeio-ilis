// Runs one register command: the toast with «Αναίρεση», and an optional warning that never blocks.
// Purpose: `useAssetDo` (returns `doIt(cmd, message, warning?, close?)`) and `assetRef` (how a command names a row).
// Does NOT: build the commands (the dialogs do) or change the state (core/commands/handlers/assets.ts does).
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts `useDo` and `same`, #346). Every
//   change of the register is one command, so one undo.
// Covering test: test/assets.test.ts (commands), test/screens-assets.test.ts.
import type { AssetRow } from '../../../../core/assets/assets';
import type { Asset } from '../../../../core/model/assets';
import type { Command } from '../../../../core/commands/types';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';

/**
 * How a command names the row it changes: a stored record by its id, a virtual row (the main weapon of a person, from
 * the people list) with its data, so the command can turn it into a record.
 */
export const assetRef = (r: AssetRow): { id: string; base?: Asset } =>
  r.stored ? { id: r.key } : { id: r.key, base: r.a };

/** The runner: true when the command was done (then the toast shows and `close` runs). */
export type AssetDo = (cmd: Command, msg: string, warn?: string, close?: () => void) => Promise<boolean>;

/** Hook: the function that runs a register command and tells the user. */
export function useAssetDo(): AssetDo {
  const { run, undoMark } = useStore();
  const toast = useToast();
  return async (cmd, msg, warn, close) => {
    if ((await run(cmd, false)) === null) return false;
    toast(
      warn
        ? {
            tone: 'warn',
            title: msg,
            text: (
              <span>
                <b>Προσοχή:</b> {warn}
              </span>
            ),
            actions: [undoMark()],
          }
        : { text: msg, actions: [undoMark()] },
    );
    close?.();
    return true;
  };
}
