// The dialog «Αρχείο οπλισμού της μονάδας σου: αντιστοίχιση»: the mapping and the import of the weapons file of another unit.
//
// Purpose: `WeaponMapDialog` shows the body with the four steps and saves the profile, or saves it and puts the weapons into
//   the register (after the question «Να μπουν;»).
// Does NOT: hold the state (useWeaponMap does) or read the file (main read it: `book`). The file is never written.
// Owner layer: renderer/features/weapon-map.
// Why: ported from main (#373). Ό,τι μένει άγνωστο δεν μπαίνει στο Μητρώο.
// Covering test: test/weapon-unit.test.ts (the body); the dialog is driven by hand.
import { Button, Dialog } from '../../../shared/ui';
import type { BookIn } from '../model/weaponNow';
import { useWeaponMap } from '../model/useWeaponMap';
import { WeaponMapBody } from './WeaponMapBody';

/** Props of `WeaponMapDialog`. */
export interface WeaponMapDialogProps {
  book: BookIn;
  onClose: () => void;
}

/** The dialog. */
export function WeaponMapDialog({ book, onClose }: WeaponMapDialogProps) {
  const m = useWeaponMap(book, onClose);
  const { model, edits: e, busy } = m;
  const asking =
    'Να μπουν ' +
    model.plan.apply.primary.length +
    ' κύρια όπλα στο Δυναμολόγιο και ' +
    model.plan.apply.assets.length +
    ' νέες εγγραφές στο Μητρώο; Δεν αλλάζει και δεν σβήνεται τίποτα που υπάρχει.';
  return (
    <Dialog
      size="xl"
      title="Πού γράφει η εφαρμογή σε αυτό το Excel: Αρχείο οπλισμού"
      description={book.name + ' · μόνο ανάγνωση, το αρχείο δεν αλλάζει'}
      onClose={onClose}
      dirty={e.dirty}
      footer={
        <>
          <span className="tm__foot">{e.ask ? asking : 'Ό,τι μένει άγνωστο δεν μπαίνει στο Μητρώο.'}</span>
          {e.ask ? (
            <>
              <Button variant="outline" onClick={() => e.setAsk(false)}>
                Όχι
              </Button>
              <Button disabled={busy} onClick={m.doImport}>
                Ναι, εισαγωγή
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => m.setStep('try')}>
                Δοκιμή
              </Button>
              <Button variant="outline" disabled={busy} onClick={m.saveOnly}>
                Αποθήκευση αντιστοίχισης
              </Button>
              <Button
                disabled={!m.n || busy}
                why="Δεν υπάρχει κάτι νέο να μπει"
                onClick={() => {
                  m.setStep('try');
                  e.setAsk(true);
                }}
              >
                Εισαγωγή στο Μητρώο…
              </Button>
            </>
          )}
        </>
      }
    >
      <WeaponMapBody
        model={model}
        step={m.step}
        onStep={m.setStep}
        setRole={e.setRole}
        setCat={e.setCat}
        setPick={e.setPick}
        setType={e.setType}
        setPlace={e.setPlace}
        setHolder={e.setHolder}
        createType={e.createType}
        createPlace={e.createPlace}
      />
    </Dialog>
  );
}
