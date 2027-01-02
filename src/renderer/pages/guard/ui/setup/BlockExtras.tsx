// The parts of the «Υπηρεσίες» card for delete and hide (Michael, 1/12).
// Purpose: `baseFormBar` («Κρύψε» ΣΒΕΝ/ΣΠΕΝ),
//   `goneLine` (deleted services and hidden forms, each with «Επαναφορά») and `DelBlockDialog`.
// Does NOT: hold state (model/useBlocks.ts, model/blockActions.ts) or the texts (model/blocksView.ts).
// Owner layer: renderer/pages/settings. Why: a port of main #430; new markup in BEM (blocks.css), next to the old rows
//   of BlocksCard.tsx. The parts are plain functions, like the rows of the card.
// Covering test: test/delete-service.test.ts, test/settings-blocks-view.test.ts, test/screens-settings-guide.test.ts.
import { PHASE_NAME } from '../../../../../shared/domain';
import { dmy } from '../../../../../shared/dates';
import { Button, Dialog } from '../../../../shared/ui';
import { hideWhy } from '../../model/setup/blocksView';
import type { useBlocks } from '../../model/setup/useBlocks';
import { DelServiceDialog } from './DelServiceDialog';

type BlocksModel = ReturnType<typeof useBlocks>;

/** The bar of ΣΒΕΝ / ΣΠΕΝ: they are not deleted, «Κρύψε» takes them out of the lists. */
export function baseFormBar(m: BlocksModel) {
  const { state, cur, hide } = m;
  const why = hideWhy(state.settings, cur.id);
  return (
    <div className="svc-bar">
      <span className="svc-bar__text">
        Η ΦΡΟΥΡΑ {cur.name} δεν διαγράφεται· κρύβεται από τις λίστες και μένει ως βάση των δικών σου σετ υπηρεσιών
      </span>
      <Button
        size="sm"
        variant="ghost"
        disabled={!!why}
        why={why}
        onClick={() => hide(cur.id as 'sven' | 'spen', true)}
      >
        Κρύψε
      </Button>
    </div>
  );
}

/** «Διαγραμμένες: … · Επαναφορά» and «Κρυμμένα σετ: … · Επαναφορά»; nothing when both are empty. */
export function goneLine(m: BlocksModel) {
  const { goneList, hiddenPh, restore, hide } = m;
  if (!goneList.length && !hiddenPh.length) return null;
  return (
    <div className="svc-gone">
      {goneList.length > 0 && (
        <p className="svc-gone__line">
          Διαγραμμένες:{' '}
          {goneList.map((g) => (
            <span key={g.id} className="svc-gone__item">
              {g.name} ({dmy(g.day)}){' '}
              <Button size="sm" variant="link" onClick={() => restore(g)}>
                Επαναφορά
              </Button>
            </span>
          ))}
          <span className="svc-gone__note">Οι περασμένες υπηρεσίες τους μένουν στον Έλεγχο.</span>
        </p>
      )}
      {hiddenPh.length > 0 && (
        <p className="svc-gone__line">
          Κρυμμένα σετ υπηρεσιών:{' '}
          {hiddenPh.map((id) => (
            <span key={id} className="svc-gone__item">
              ΦΡΟΥΡΑ {PHASE_NAME[id]}{' '}
              <Button size="sm" variant="link" onClick={() => hide(id, false)}>
                Επαναφορά
              </Button>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** «Διαγραφή: …»: says what happens on each paper (PC.4b), then deletes the service. */
export function DelBlockDialog({ m }: { m: BlocksModel }) {
  const { dl, setDl, delBlock, state, phase, today } = m;
  if (!dl) return null;
  const close = () => setDl(null);
  const go = (keep = false) => {
    close();
    return delBlock(dl, keep);
  };
  return (
    <DelServiceDialog
      state={state}
      phase={phase}
      id={dl.id}
      name={dl.name}
      today={today}
      onCancel={close}
      onDelete={go}
    />
  );
}

/** «Διαγραφή: ΦΡΟΥΡΑ …»: asks before an own set of services is deleted (P-198 a). */
export function DelPhaseDialog({ m }: { m: BlocksModel }) {
  const { askDel, setAskDel, del, cur } = m;
  if (!askDel) return null;
  const close = () => setAskDel(false);
  const go = () => {
    close();
    return del();
  };
  return (
    <Dialog
      role="alertdialog"
      title={'Διαγραφή: ΦΡΟΥΡΑ ' + cur.name}
      description="Θα διαγραφεί το σετ υπηρεσιών και οι θέσεις του. Αν κάποια θέση του έχει υπηρεσίες από μέρες που πέρασαν, το σετ μένει κρυμμένο για το ιστορικό."
      onClose={close}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={close}>
            Άκυρο
          </Button>
          <Button variant="destructive" onClick={go}>
            Διαγραφή
          </Button>
        </>
      }
    />
  );
}
