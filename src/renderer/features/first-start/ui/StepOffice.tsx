// Step 2 «Γραφείο»: the level of this office, and the invitation of the office above.
//
// Purpose: `StepOffice`: the six levels (`TIER_LEVELS`) and «Άνοιξε πρόσκληση…» (the same call as the card
//   «Επίπεδο γραφείου»). The level is written only at «Τέλος».
// Does NOT: write the level, send packages or make invitations for offices below (the card and «Ανταλλαγή» do).
// Owner layer: renderer/features/first-start. Why: PB.1a, mockup A2. A step of its own so more desks can be added later.
// Covering test: test/pb1-first-start-ui.test.ts.
import { aboveName } from '../model/officeView';
import { TIER_LEVELS } from '../model/levels';
import { tierOf } from '../../../../core/org';
import type { WizardModel } from '../model/useWizard';
import { useDeskOpen } from '../../../shared/model';
import { Button, useToast } from '../../../shared/ui';
import { Tile } from './Tile';

/** The level choice and the invitation. */
export function StepOffice({ m }: { m: WizardModel }) {
  const toast = useToast();
  const deskOpen = useDeskOpen();
  const openInvite = async () => {
    const r = await window.api.orgOpenInvite();
    if (!r) return;
    if (!r.ok) return toast({ tone: 'bad', text: r.error });
    m.setOrg(r.org);
    toast({ tone: 'ok', text: 'Η πρόσκληση άνοιξε. Πάνω από εσένα είναι: ' + aboveName(r.org) });
  };
  return (
    <div className="fs-step">
      <div className="fs-tiles fs-tiles--3">
        {TIER_LEVELS.map((x) => (
          <Tile
            key={x.tier}
            title={x.title}
            help={x.help}
            on={tierOf(m.d) === x.tier}
            onPick={() => m.set({ level: x.level, tier: x.tier })}
          />
        ))}
      </div>
      {m.problem && (
        <p className="fs-bad" role="alert">
          {m.problem}
        </p>
      )}
      <div className="fs-card">
        <b>Πώς δουλεύουν πολλά γραφεία</b>
        <p className="fs-help">
          Κάθε γραφείο έχει τη δική του εφαρμογή και τα δικά του δεδομένα. Στέλνει ένα πακέτο στο γραφείο από πάνω
          (στικάκι ή κοινός φάκελος). Το γραφείο από πάνω βλέπει όλα τα γραφεία, μόνο για ανάγνωση.
        </p>
        <p className="fs-help">
          Πάνω από εσένα: <b>{m.org ? aboveName(m.org) : 'Κανένα'}</b>
        </p>
        <div className="fs-acts">
          <Button size="sm" variant="outline" onClick={openInvite}>
            Άνοιξε πρόσκληση…
          </Button>
          <Button size="sm" variant="outline" onClick={deskOpen.open}>
            Άνοιξε πρόσκληση γραφείου (.gid)…
          </Button>
        </div>
        {deskOpen.dialog}
        <p className="fs-help">
          Δεν έχεις πρόσκληση ακόμα; Το κάνεις μετά, από Ρυθμίσεις › Μονάδα και έντυπα › Επίπεδο γραφείου.
        </p>
      </div>
    </div>
  );
}
