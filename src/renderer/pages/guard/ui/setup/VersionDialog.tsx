// «Νέα έκδοση από…» of a service (Michael, 1/12; main #433).
// Purpose: `VersionDialog`: picks the first day of a copy of the service; the old one ends the day before. The user
//   then changes the copy with «Επεξεργασία».
// Does NOT: build the copy or move the duties (the command `blockVersion` does, core/commands/handlers/blockVersion.ts)
//   or hold the rules of the day (model/blocksView.ts `versionWhy`, `versionStart`).
// Owner layer: renderer/pages/settings. Why: a new dialog of the «Υπηρεσίες» card in the rewrite look: the shared
//   Dialog, DateField, Button and Why, no own CSS.
// Covering test: test/settings-blocks-view.test.ts (day rules), test/service-dates.test.ts (command).
import { useState } from 'react';
import { addDays, dmy } from '../../../../../shared/dates';
import type { BlockDef, Phase } from '../../../../../shared/domain';
import { useStore } from '../../../../shared/model';
import { Button, DateField, Dialog, useToast, Why, type ValueEvent } from '../../../../shared/ui';
import { versionStart, versionWhy } from '../../model/setup/blocksView';

/** Props of `VersionDialog`. */
export interface VersionDialogProps {
  phase: Phase;
  b: BlockDef;
  onClose: () => void;
}

/** The day of the new version, with «Δημιουργία» off while the day is not allowed. */
export function VersionDialog({ phase, b, onClose }: VersionDialogProps) {
  const { run, today } = useStore();
  const toast = useToast();
  const [d, setD] = useState<string>(() => versionStart(b, today));
  const why = versionWhy(b, d, today);
  const save = async () => {
    if (await run({ t: 'blockVersion', phase, id: b.id, from: d }, false)) {
      onClose();
      toast({ text: b.name + ': νέα έκδοση από ' + dmy(d) });
    }
  };
  return (
    <Dialog
      title={'Νέα έκδοση: ' + b.name}
      description="Φτιάχνει αντίγραφο της υπηρεσίας που ισχύει από αυτή τη μέρα και μετά. Η παλιά τελειώνει την προηγούμενη μέρα. Μετρούν μαζί στη δικαιοσύνη και έχουν την ίδια στήλη στον Έλεγχο υπηρεσιών."
      onClose={onClose}
      footer={
        <>
          <Why text={why} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!!why} why={why} onClick={save}>
            Δημιουργία
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="vb-d">
          Από τη μέρα
        </label>
        <DateField
          id="vb-d"
          className="ui-input"
          min={addDays(today, 1)}
          value={d}
          onChange={(e: ValueEvent) => setD(e.target.value || '')}
        />
      </div>
    </Dialog>
  );
}
