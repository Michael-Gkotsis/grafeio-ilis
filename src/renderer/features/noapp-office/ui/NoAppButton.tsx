// «+ Γραφείο χωρίς εφαρμογή…»: the button and the small dialog that adds an office below that has no app (L6.3).
//
// Purpose: `NoAppButton` asks the own name first when it is empty (like an invitation), then the name of the new office, then calls
//   `orgAddNoApp`. The new org file goes to the context.
// Does NOT: make the Excel form (FormDialog.tsx) or decide the rules (main/features/org/invite.ts `makeNoApp`).
// Owner layer: renderer/features/noapp-office. Why: the level card and the screen «Ανταλλαγή» may not import each other.
// Covering test: test/levels-noapp-ui.test.ts.
import { useState, type ComponentType } from 'react';
import { MAX_NAME, type OrgFile } from '../../../../core/org';
import { useOrg } from '../../../shared/model';
import { Button, Dialog, useToast } from '../../../shared/ui';
import { NOAPP_INTRO, addProblem } from '../model/view';

/** The dialog with the name field and the sentence. */
function AddDialog({ org, onGo, onClose }: { org: OrgFile; onGo: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const why = name.trim() ? addProblem(org, name) : 'Γράψε πρώτα το όνομα';
  const go = () => {
    if (!why) onGo(name.trim());
  };
  return (
    <Dialog
      title="Γραφείο χωρίς εφαρμογή"
      description={NOAPP_INTRO}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!!why} why={why ?? undefined} onClick={go}>
            Πρόσθεσέ το
          </Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="na-name">
          Όνομα του γραφείου
        </label>
        <input
          id="na-name"
          className="ui-input"
          data-autofocus=""
          maxLength={MAX_NAME}
          placeholder="π.χ. 3η Διμοιρία"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') go();
          }}
        />
      </div>
    </Dialog>
  );
}

/**
 * The button; it shows the dialogs itself. `NameAsk` = the dialog that asks the own office name (the page gives `OwnNameDialog` of
 * `features/org-send`: a slice may not import another slice of its layer).
 */
export function NoAppButton({ NameAsk }: { NameAsk: ComponentType<{ onSaved: () => void; onClose: () => void }> }) {
  const { org, setOrg } = useOrg();
  const toast = useToast();
  const [step, setStep] = useState<'none' | 'own' | 'name'>('none');
  if (!org) return null;
  const add = async (name: string) => {
    setStep('none');
    const r = await window.api.orgAddNoApp(name);
    if (!r.ok) return toast({ tone: 'bad', text: r.error });
    setOrg(r.org);
    toast({
      tone: 'ok',
      text: 'Το γραφείο «' + name + '» μπήκε στη λίστα. Φτιάξε του το έντυπο Excel από την «Ανταλλαγή».',
    });
  };
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setStep(org.self.name ? 'name' : 'own')}>
        + Γραφείο χωρίς εφαρμογή…
      </Button>
      {step === 'own' && <NameAsk onSaved={() => setStep('name')} onClose={() => setStep('none')} />}
      {step === 'name' && <AddDialog org={org} onGo={add} onClose={() => setStep('none')} />}
    </>
  );
}
