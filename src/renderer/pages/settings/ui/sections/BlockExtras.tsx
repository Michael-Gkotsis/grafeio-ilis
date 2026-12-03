// The parts of the «Υπηρεσίες» card for delete and hide (Michael, 1/12).
// Purpose: `lyRow` (the Λ/Υ or Δ/Υ alone: «Ενεργός», «Επεξεργασία», «⋯» with «Διαγραφή…», main #531),
//   `baseFormBar` («Κρύψε» ΣΒΕΝ/ΣΠΕΝ),
//   `goneLine` (deleted services and hidden forms, each with «Επαναφορά») and `DelBlockDialog`.
// Does NOT: hold state (model/useBlocks.ts, model/blockActions.ts) or the texts (model/blocksView.ts).
// Owner layer: renderer/pages/settings. Why: a port of main #430; new markup in BEM (blocks.css), next to the old rows
//   of BlocksCard.tsx. The parts are plain functions, like the rows of the card.
// Covering test: test/delete-service.test.ts, test/settings-blocks-view.test.ts, test/screens-settings-guide.test.ts.
import type { ChangeEvent } from 'react';
import { PHASE_NAME, type BlockDef } from '../../../../../shared/domain';
import { dmy } from '../../../../../shared/dates';
import { Button, Dialog } from '../../../../shared/ui';
import { MenuBtn } from '../../../../widgets/registry-kit';
import { DEL_TEXT, hideWhy, lyActiveTip } from '../../model/blocksView';
import type { useBlocks } from '../../model/useBlocks';

type BlocksModel = ReturnType<typeof useBlocks>;

/**
 * One row for the Λ/Υ or the Δ/Υ: each one is active, inactive or deleted on its own. Same line as a service (main
 * #531): no number, «Ενεργός», «Επεξεργασία» and «⋯» with «Διαγραφή…».
 */
export function lyRow(m: BlocksModel, b: BlockDef, x: BlockDef['posts'][number]) {
  const { run, phase, setEd, setDl } = m;
  const k = x.k as 'ly' | 'dy';
  return (
    <div key={'ly:' + x.k} className={'svc-row' + (x.hidden ? ' svc-row--off' : '')}>
      <span className="svc-row__n" />
      <span className="svc-row__main">
        <b className="svc-row__name">{x.label}</b>
        <small className="svc-row__meta">
          {x.hidden ? 'ανενεργός' : 'ενεργός'} · κωδικός {x.code || '?'}
        </small>
      </span>
      <span className="svc-row__acts">
        <label className="ui-checkrow svc-row__on" data-tip={lyActiveTip(!!x.hidden)}>
          <input
            type="checkbox"
            className="ui-check"
            aria-label={'Ενεργός: ' + x.label}
            checked={!x.hidden}
            onChange={(e: ChangeEvent<HTMLInputElement>) => run({ t: 'setLyPost', phase, k, hidden: !e.target.checked })}
          />
          {' Ενεργός'}
        </label>
        <Button size="sm" variant="outline" onClick={() => setEd(b.id)}>
          Επεξεργασία
        </Button>
        <MenuBtn
          variant="ghost"
          size="sm"
          glyph="⋯"
          caretOnly
          label={'Περισσότερα: ' + x.label}
          tip="Διαγραφή"
          items={[{ label: 'Διαγραφή…', fn: () => setDl({ id: b.id, k, name: x.label }) }]}
        />
      </span>
    </div>
  );
}

/** The bar of ΣΒΕΝ / ΣΠΕΝ: they are not deleted, «Κρύψε» takes them out of the lists. */
export function baseFormBar(m: BlocksModel) {
  const { state, cur, hide } = m;
  const why = hideWhy(state.settings, cur.id);
  return (
    <div className="svc-bar">
      <span className="svc-bar__text">
        Η ΦΡΟΥΡΑ {cur.name} δεν διαγράφεται· κρύβεται από τις λίστες και μένει ως βάση των δικών σου εντύπων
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

/** «Διαγραμμένες: … · Επαναφορά» and «Κρυμμένα έντυπα: … · Επαναφορά»; nothing when both are empty. */
export function goneLine(m: BlocksModel) {
  const { goneList, hiddenPh, restore, hide } = m;
  if (!goneList.length && !hiddenPh.length) return null;
  return (
    <div className="svc-gone">
      {goneList.length > 0 && (
        <p className="svc-gone__line">
          Διαγραμμένες:{' '}
          {goneList.map((g) => (
            <span key={g.id + (g.k || '')} className="svc-gone__item">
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
          Κρυμμένα έντυπα:{' '}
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

/** «Διαγραφή: …»: says what happens, then deletes the service (or the Λ/Υ or Δ/Υ alone). */
export function DelBlockDialog({ m }: { m: BlocksModel }) {
  const { dl, setDl, delBlock } = m;
  if (!dl) return null;
  const close = () => setDl(null);
  const go = () => {
    close();
    return delBlock(dl);
  };
  return (
    <Dialog
      role="alertdialog"
      title={'Διαγραφή: ' + dl.name}
      description={DEL_TEXT}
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
