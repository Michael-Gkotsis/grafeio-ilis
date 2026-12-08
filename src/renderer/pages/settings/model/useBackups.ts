// State of the «Αντίγραφα ασφαλείας» card: the list of backups and the buttons.
// Purpose: `useBackups`, the hooks of `BackupsCard`, in the order the card always called them.
// Does NOT: draw anything (ui/sections/BackupsCard.tsx), hold the texts (model/backupsView.ts) or hold the restore
//   (features/restore-backup: the question, what is lost, «Φέρε αντίγραφο…»).
// Owner layer: renderer/pages/settings. Why: moved from screens/settings.ts (Phase 6, S4); since P-225 «Φέρε αντίγραφο από
//   USB…» goes straight to the restore question, in one flow.
// Covering test: test/settings-backups-view.test.ts, test/screens-settings-guide.test.ts.
import { useEffect, useState } from 'react';
import type { BackupInfo } from '../../../../shared/api';
import { useRestore } from '../../../features/restore-backup';
import { useStore, useUsbCopy } from '../../../shared/model';

/**
 * Everything `BackupsCard` reads and calls.
 * @returns `boot`, `today`, the `list` (`null` while loading), `copyToUsb` and `restore` (the model of the restore
 *   question: `pick`, `plan`, `bring` = «Φέρε αντίγραφο από USB…», `ask`)
 */
export function useBackups() {
  const usb = useUsbCopy();
  const { boot, today } = useStore();
  const [list, setList] = useState<BackupInfo[] | null>(null);
  const restore = useRestore(setList);
  const load = async () => {
    setList(await window.api.listBackups());
  };
  useEffect(() => {
    load();
  }, []);
  const copyToUsb = async () => {
    if (await usb()) load();
  };
  return { boot, today, list, copyToUsb, restore };
}
