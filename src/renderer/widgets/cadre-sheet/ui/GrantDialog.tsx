// The dialog of an extra leave, a balance from last year, or the opening balance of the exemptions.
// Purpose: `GrantDialog` saves one `CadreGrant` (command `saveCadreGrant`). It never blocks: any number of days except 0
//   (0 only for last year's days: it stops the count of the app).
// Does NOT: compute balances (core/cadre/balance.ts) or delete a grant (the tab does).
// Owner layer: renderer/widgets/cadre-sheet. Why: ported from main (screens/cadreLeave.ts, Michael 17/11).
// Covering test: test/cadre-leave-screens.test.ts.
import { useState } from 'react';
import { APAL, daysTxt, leaveCfgOf, quotaBalances } from '../../../../shared/cadreBalance';
import type { Cadre, CadreGrant } from '../../../../shared/domain';
import { rankTxt } from '../../../../shared/ranks';
import { useStore } from '../../../shared/model';
import { fnShown } from '../../../shared/lib/functions';
import { UnitSettingsLink } from './UnitSettingsLink';
import { Button, Dialog, Select, Why, useDirty, useToast, type ValueEvent } from '../../../shared/ui';

/** What the dialog edits: an extra leave, the balance from last year, or the opening exemptions. */
export type GrantKind = CadreGrant['kind'];

/** Props of `GrantDialog`. `grant` is set when an existing one is changed. */
export interface GrantDialogProps {
  c: Cadre;
  year: number;
  kind: GrantKind;
  grant?: CadreGrant;
  onClose: () => void;
}

const TITLES: Record<GrantKind, string> = {
  start: 'Αρχικό υπόλοιπο απαλλαγών',
  carry: 'Υπόλοιπο από πέρσι',
  extra: 'Έξτρα άδεια',
};

/** The form state: the kind of leave, the days as typed, the year and the note. */
function useGrantForm({ c, year, kind, grant, onClose }: GrantDialogProps) {
  const { state, today, run } = useStore();
  const toast = useToast();
  const cfg = leaveCfgOf(state.settings);
  const quotas =
    kind === 'extra' ? [...cfg.quotas.filter((q) => !q.all), ...cfg.quotas.filter((q) => q.all)] : cfg.quotas;
  const [f, setF] = useState({
    quota: grant?.quota || (kind === 'start' ? APAL : quotas[0]?.id || ''),
    days: grant ? String(grant.days) : '',
    year: grant?.year || year,
    note: grant?.note || '',
  });
  const dirty = useDirty(f);
  const days = Number(String(f.days).replace(',', '.'));
  const bad = !Number.isFinite(days) || (days === 0 && (kind !== 'carry' || !f.days.trim())) || !f.quota;
  // what the app counts by itself from last year, for the kind and the year of the form
  const counted =
    kind === 'carry' ? quotaBalances(state, c.id, f.year).find((b) => b.quota.id === f.quota)?.prev?.counted : undefined;
  const why = kind === 'carry' ? 'Γράψε πόσες μέρες' : 'Γράψε πόσες μέρες (όχι 0)';
  const save = async () => {
    const note = f.note.trim();
    const saved = await run(
      {
        t: 'saveCadreGrant',
        grant: {
          ...(grant ? { id: grant.id } : {}),
          cid: c.id,
          year: f.year,
          quota: f.quota,
          days,
          kind,
          ...(note ? { note } : {}),
        },
      },
      false,
    );
    if (saved) {
      onClose();
      toast({ text: rankTxt(c) + ' ' + c.last + ': ' + TITLES[kind].toLowerCase() + ' ' + daysTxt(days) });
    }
  };
  const ty = Number(today.slice(0, 4));
  const years = [...new Set([ty - 1, ty, ty + 1, year, f.year])].sort();
  const duty = fnShown(state.settings, 'cadre.duty');
  return { cfg, quotas, f, setF, dirty, bad, why, counted, save, years, duty };
}

type GrantForm = ReturnType<typeof useGrantForm>;

/** The select of the leave kind, with the hint to make a kind that only some members have. */
function KindField({ kind, form }: { kind: GrantKind; form: GrantForm }) {
  const { cfg, quotas, f, setF } = form;
  return (
    <div className="field">
      <label className="field__label" htmlFor="lg-q">
        Είδος άδειας
      </label>
      <Select
        id="lg-q"
        className="ui-input"
        value={f.quota}
        onChange={(e: ValueEvent) => setF({ ...f, quota: e.target.value })}
      >
        {quotas.map((q) => (
          <option key={q.id} value={q.id}>
            {q.name}
            {q.all ? '' : ' (μόνο όπου δοθεί)'}
          </option>
        ))}
      </Select>
      {kind === 'extra' && !cfg.quotas.some((q) => !q.all) && (
        <span className="field__help">
          Για άδεια που δεν έχουν όλοι (π.χ. Γονική), φτιάξε είδος στις <UnitSettingsLink /> με «Μόνο σε όποιον τη
          δώσεις».
        </span>
      )}
    </div>
  );
}

/** The fields: kind of leave, days, year, note and the help line of the opening balance. */
function GrantFields({ kind, form }: { kind: GrantKind; form: GrantForm }) {
  const { f, setF, years, duty, counted } = form;
  return (
    <>
      {kind !== 'start' && <KindField kind={kind} form={form} />}
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor="lg-d">
            {kind === 'start' ? 'Απαλλαγές που έχει' : 'Μέρες'}
          </label>
          <input
            id="lg-d"
            className="ui-input"
            type="text"
            inputMode="decimal"
            data-autofocus=""
            style={{ maxWidth: '120px' }}
            value={f.days}
            onChange={(e) => setF({ ...f, days: e.target.value })}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="lg-y">
            {kind === 'start' ? 'Από την 1/1 του' : 'Χρονιά'}
          </label>
          <Select
            id="lg-y"
            className="ui-input"
            value={String(f.year)}
            onChange={(e: ValueEvent) => setF({ ...f, year: Number(e.target.value) })}
          >
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {counted != null && (
        <span className="field__help">
          Από το {f.year - 1} η εφαρμογή μετρά {daysTxt(counted)}. Ο αριθμός που γράφεις ισχύει αντί γι’ αυτό.
        </span>
      )}
      <div className="field">
        <label className="field__label" htmlFor="lg-n">
          Σημείωση
        </label>
        <input
          id="lg-n"
          className="ui-input"
          value={f.note}
          placeholder={
            kind === 'start'
              ? 'π.χ. όσες είχε ως 31/10'
              : kind === 'carry'
                ? 'π.χ. από το ' + (f.year - 1)
                : 'π.χ. Γονική άδεια ΔΝ 123/2026'
          }
          onChange={(e) => setF({ ...f, note: e.target.value })}
        />
      </div>
      {kind === 'start' && (
        <span className="field__help">
          {duty
            ? 'Μπαίνει στην αρχή της χρονιάς και προστίθεται στις απαλλαγές που κέρδισε από τις υπηρεσίες της εφαρμογής.'
            : 'Μπαίνει στην αρχή της χρονιάς.'}
        </span>
      )}
    </>
  );
}

/** The dialog. */
export function GrantDialog(props: GrantDialogProps) {
  const { c, kind, onClose } = props;
  const form = useGrantForm(props);
  const { dirty, bad, why, save } = form;
  return (
    <Dialog
      title={TITLES[kind] + ': ' + rankTxt(c) + ' ' + c.last}
      onClose={onClose}
      dirty={dirty && 'Δεν αποθηκεύτηκε. Αν κλείσεις, χάνεται.'}
      footer={
        <>
          <Why text={bad && why} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={bad} why={why} onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <GrantFields kind={kind} form={form} />
    </Dialog>
  );
}
