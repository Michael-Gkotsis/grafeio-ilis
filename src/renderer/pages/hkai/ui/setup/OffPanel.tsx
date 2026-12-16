// The panel of «ΑΞΙΩΜΑΤΙΚΟΙ ΥΠΗΡΕΣΙΑΣ»: how each duty officer is written, and what is written when nobody has the duty.
// Purpose: `OffPanel` keeps a draft of `Settings.hkai.offFmt` (format + «—»), shows the line of today, and saves with ONE command.
// Does NOT: change who the officers are (the cadre schedule does) or the hand text of the day (the ΗΚΑΙ screen): that text still wins.
// Owner layer: renderer/pages/hkai. Why: PC.6c (Michael 15/12, mockup C14). With nothing saved the line is the old one, word for word.
// Covering test: test/pc6c-parts-screen.test.ts.
import { useEffect, useState } from 'react';
import { hkOffLine } from '../../../../../core/cadre/hkOff';
import type { HkOffFmt } from '../../../../../core/model/hkaiSettings';
import { usePending } from '../../../../shared/lib/pending';
import { useStore } from '../../../../shared/model';
import { Button, Segmented, useToast } from '../../../../shared/ui';
import type { BackEdit } from '../../model/useBackEdit';
import { FmtField } from './FmtField';
import { OffSvc } from './OffSvc';

const same = (a: HkOffFmt | undefined, b: HkOffFmt | undefined) =>
  (a?.fmt ?? '') === (b?.fmt ?? '') &&
  !!a?.dash === !!b?.dash &&
  (a?.svc ?? []).join('\u0000') === (b?.svc ?? []).join('\u0000');

/** The panel. */
export function OffPanel({ edit }: { edit: BackEdit }) {
  const { state, today } = useStore();
  const toast = useToast();
  const saved = edit.offFmt;
  const [draft, setDraft] = useState<HkOffFmt>(saved ?? {});
  const sig = JSON.stringify(saved ?? {});
  // why: the draft follows the saved settings after an undo
  useEffect(() => setDraft(saved ?? {}), [sig]);
  const [mode, setMode] = useState<'yp' | 'svc'>(saved?.svc?.length ? 'svc' : 'yp');
  useEffect(() => setMode(saved?.svc?.length ? 'svc' : 'yp'), [sig]);
  const setSvc = (svc: string[]) => setDraft({ ...draft, svc: svc.length ? svc : undefined });
  const pickMode = (m: 'yp' | 'svc') => {
    setMode(m);
    if (m === 'yp' && draft.svc) setSvc([]);
  };
  const dirty = !same(draft, saved);
  const save = async () => {
    const ok = await edit.saveOff(draft);
    if (ok) toast({ text: 'Η γραμμή «Αξιωματικοί» αποθηκεύτηκε.' });
    return ok;
  };
  usePending(dirty, { label: 'Αξιωματικοί υπηρεσίας', save, discard: () => setDraft(saved ?? {}) });
  const now = hkOffLine(
    { ...state, settings: { ...state.settings, hkai: { ...state.settings.hkai, offFmt: dirty ? draft : saved } } },
    today,
  );
  return (
    <div className="hkback__form">
      <h3 className="hkstates__title">ΑΞΙΩΜΑΤΙΚΟΙ ΥΠΗΡΕΣΙΑΣ</h3>
      <p className="note">
        {mode === 'svc'
          ? 'Μία γραμμή για κάθε υπηρεσία στελέχους που διάλεξες, π.χ. «ΑΥΔΜ: ΛΓΟΣ (ΠΖ) ΑΛΦΑ ΑΝΤΩΝΙΟΣ».'
          : 'Μία γραμμή για κάθε αξιωματικό που έχει υπηρεσία εντός στρατοπέδου.'}{' '}
        Αν γράψεις κείμενο στην ΗΚΑΙ της μέρας,
        γράφεται αυτό.
      </p>
      <OffSvc draft={draft} mode={mode} onMode={pickMode} onSvc={setSvc} />
      <FmtField
        label="Η γραμμή γράφει"
        value={draft.fmt ?? ''}
        onChange={(fmt) => setDraft({ ...draft, fmt: fmt || undefined })}
      />
      <div className="field">
        <span className="field__label">Αν κανείς δεν έχει την υπηρεσία</span>
        <Segmented
          value={draft.dash ? 'dash' : 'empty'}
          onChange={(v) => setDraft({ ...draft, dash: v === 'dash' ? true : undefined })}
          items={[
            { value: 'dash', label: 'Γράψε «—»' },
            { value: 'empty', label: 'Άφησε κενό' },
          ]}
        />
      </div>
      <p className="note hkback__sample">Σήμερα γράφει: {now || '(τίποτα)'}</p>
      {dirty && (
        <div className="toolbar">
          <Button size="sm" onClick={save}>
            Αποθήκευση
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDraft(saved ?? {})}>
            Άκυρο
          </Button>
        </div>
      )}
    </div>
  );
}
