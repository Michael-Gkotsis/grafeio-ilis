// The state of a restore from a backup: the picked copy, what it loses, «Φέρε αντίγραφο…» and the restore itself.
// Purpose: `useRestore` is used by the card «Αντίγραφα ασφαλείας» and by the welcome card of «Σήμερα».
// Does NOT: draw anything (ui/RestoreDialog.tsx) or word the question (model/restoreView.ts).
// Owner layer: renderer/features/restore-backup. Why: P-225, «Φέρε τα δεδομένα από αντίγραφο…» is one flow: pick the file,
//   one question with its day and hour, restore. Settings and the welcome card must not each hold a copy of it.
// Covering test: test/backups-restore.test.ts.
import { useEffect, useState } from 'react';
import type { BackupInfo, RestorePlan } from '../../../../shared/api';
import { useToast } from '../../../shared/ui';

/** `undefined` while main counts, `null` when it could not. */
type PlanState = RestorePlan | null | undefined;

/**
 * @param onListed called with the new list after a file was brought in (the card shows it)
 * @returns `pick` (the copy the question is about), `plan`, `bring` (pick a file, then ask about it), `ask` (ask about a
 *   copy of the list), `cancel` and `restore` (an error is a toast; a good restore relaunches the app)
 */
export function useRestore(onListed?: (list: BackupInfo[]) => void) {
  const toast = useToast();
  const [pick, setPick] = useState<BackupInfo | null>(null);
  const [plan, setPlan] = useState<PlanState>(undefined);
  useEffect(() => {
    setPlan(undefined);
    if (!pick) return;
    let on = true;
    const load = async () => {
      const r = await window.api.restorePlan(pick.name);
      if (on) setPlan(r.ok ? { days: r.days, actions: r.actions } : null);
    };
    load();
    return () => {
      on = false;
    };
  }, [pick]);
  const bring = async () => {
    const r = await window.api.importBackup();
    if (!r) return;
    if (!r.ok) {
      toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
      return;
    }
    const list = await window.api.listBackups();
    onListed?.(list);
    const b = list.find((x) => x.name === r.name);
    if (b) setPick(b);
  };
  const restore = async (b: BackupInfo) => {
    const r = await window.api.restoreBackup(b.name);
    setPick(null);
    if (!r.ok) toast({ tone: 'bad', title: 'Δεν έγινε.', text: r.error });
  };
  return { pick, plan, bring, ask: setPick, cancel: () => setPick(null), restore };
}

/** What `useRestore` returns. */
export type RestoreModel = ReturnType<typeof useRestore>;
