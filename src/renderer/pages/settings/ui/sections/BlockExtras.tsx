// The parts of the «Υπηρεσίες» card for delete and hide (Michael, 1/12).
// Purpose: `lyRow` (the Λ/Υ or Δ/Υ alone: «Ενεργός», «Επεξεργασία», «Διαγραφή»), `rowEnd` («Νέα έκδοση από…» and
//   «Διαγραφή» of a service, main #433), `baseFormBar` («Κρύψε» ΣΒΕΝ/ΣΠΕΝ),
//   `goneLine` (deleted services and hidden forms, each with «Επαναφορά») and `DelBlockDialog`.
// Does NOT: hold state (model/useBlocks.ts, model/blockActions.ts) or the texts (model/blocksView.ts).
// Owner layer: renderer/pages/settings. Why: a port of main #430; new markup in BEM (blocks.css), next to the old rows
//   of BlocksCard.tsx. The parts are plain functions, like the rows of the card.
// Covering test: test/delete-service.test.ts, test/settings-blocks-view.test.ts, test/screens-settings-guide.test.ts.
import type { ChangeEvent } from 'react';
import { PHASE_NAME, type BlockDef } from '../../../../../shared/domain';
import { dmy } from '../../../../../shared/dates';
import { Button, Dialog } from '../../../../shared/ui';
import { DEL_TEXT, VERSION_TIP, hideWhy, lyActiveTip } from '../../model/blocksView';
import type { useBlocks } from '../../model/useBlocks';
import type { DelAsk } from '../../model/blockActions';

type BlocksModel = ReturnType<typeof useBlocks>;

/** «Διαγραφή» of a service (or of the Λ/Υ or Δ/Υ alone): opens `DelBlockDialog`. */
export function delButton(m: BlocksModel, ask: DelAsk) {
  return (
    <Button size="sm" variant="ghost" aria-label={'Διαγραφή: ' + ask.name} onClick={() => m.setDl(ask)}>
      Διαγραφή
    </Button>
  );
}

/** The end of a service row: «Νέα έκδοση από…» (main #433, off for an inactive service) and «Διαγραφή». */
export function rowEnd(m: BlocksModel, b: BlockDef) {
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        aria-label={'Νέα έκδοση: ' + b.name}
        data-tip={VERSION_TIP}
        disabled={b.hidden}
        onClick={() => m.setVer(b.id)}
      >
        Νέα έκδοση από…
      </Button>
      {delButton(m, { id: b.id, name: b.name })}
    </>
  );
}

/** One row for the Λ/Υ or the Δ/Υ: each one is active, inactive or deleted on its own. */
export function lyRow(m: BlocksModel, b: BlockDef, x: BlockDef['posts'][number]) {
  const { run, phase, setEd } = m;
  const k = x.k as 'ly' | 'dy';
  return (
    <div key={'ly:' + x.k} className={'svc-row' + (x.hidden ? ' svc-row--off' : '')}>
      <span className="svc-row__main">
        <b className="svc-row__name">{x.label}</b>
        <small className="svc-row__meta">
          {x.hidden ? 'ανενεργός' : 'ενεργός'} · κωδικός {x.code || '?'}
        </small>
      </span>
      <label className="ui-checkrow" data-tip={lyActiveTip(!!x.hidden)}>
        <input
          type="checkbox"
          className="ui-check"
          aria-label={'Ενεργός: ' + x.label}
          checked={!x.hidden}
          onChange={(e: ChangeEvent<HTMLInputElement>) => run({ t: 'setLyPost', phase, k, hidden: !e.target.checked })}
        />
        {' Ενεργός'}
      </label>
      <span className="svc-row__acts">
        <Button size="sm" variant="ghost" onClick={() => setEd(b.id)}>
          Επεξεργασία
        </Button>
        {delButton(m, { id: b.id, k, name: x.label })}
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
