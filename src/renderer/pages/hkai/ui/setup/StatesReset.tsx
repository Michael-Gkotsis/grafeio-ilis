// The button «Όπως τα έφερε η εφαρμογή» of «ΗΚΑΙ › Στήσιμο › Καταστάσεις» and its question.
// Purpose: `StatesReset` lists what changes («Χ: Στήλη Α → Στήλη Β») and, after «Ναι», sends ONE `setSettings` (one undo).
// Does NOT: decide what changes (core/hkai/hkStateReset.ts). The button is closed when every state is already as the app gave it.
// Owner layer: renderer/pages/hkai. Why: PC.6a left-over (Michael 15/12): one press undoes the changes of this tab.
// Covering test: test/pc6a-state-reset.test.ts.
import { useState } from 'react';
import { resetPlan } from '../../../../../core/hkai/hkStateReset';
import type { Settings } from '../../../../../shared/domain';
import { Writable } from '../../../../shared/model';
import { Button, Dialog } from '../../../../shared/ui';
import type { StatesEdit } from '../../model/useStatesEdit';

/** Props of {@link StatesReset}. */
export interface StatesResetProps {
  settings: Settings;
  edit: StatesEdit;
}

/** The button and the question. */
export function StatesReset({ settings, edit }: StatesResetProps) {
  const [ask, setAsk] = useState(false);
  const plan = resetPlan(settings);
  return (
    <Writable>
      <Button
        size="sm"
        variant="ghost"
        disabled={!plan}
        data-tip={plan ? undefined : 'Όλες οι καταστάσεις είναι ήδη όπως τις έφερε η εφαρμογή'}
        onClick={() => setAsk(true)}
      >
        Όπως τα έφερε η εφαρμογή
      </Button>
      {ask && plan && (
        <Dialog
          title="Όπως τα έφερε η εφαρμογή"
          description="Αυτές οι καταστάσεις γυρίζουν στη στήλη που δίνει η εφαρμογή:"
          dirty={false}
          onClose={() => setAsk(false)}
          footer={
            <>
              <Button variant="outline" onClick={() => setAsk(false)}>
                Άκυρο
              </Button>
              <Button
                onClick={async () => {
                  if (await edit.reset(plan)) setAsk(false);
                }}
              >
                Ναι, γύρισέ τες
              </Button>
            </>
          }
        >
          <ul className="note">
            {plan.lines.map((l) => (
              <li key={l.name}>
                {l.name}: {l.from} → {l.to}
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </Writable>
  );
}
