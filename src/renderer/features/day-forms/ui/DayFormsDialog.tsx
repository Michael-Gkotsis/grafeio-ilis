// «Έντυπα ημέρας» (Σήμερα): η αυριανή ΦΡΟΥΡΑ, η σημερινή ΗΚΑΙ και οι σημερινοί Εξοδούχοι με έναν προέλεγχο για όλα,
// μετά «Αποθήκευση όλων σε Excel» (ανοίγουν στο Excel) ή «Τύπωσε όλα» (μία προεπισκόπηση εκτύπωσης μετά την άλλη).
// Μαζί και τα δικά σου έντυπα (Έντυπα) που έχουν «Βγαίνει και από τα Έντυπα ημέρας».
// Purpose: `DayFormsDialog` draws the dialog; the lines, checks and export come from `useDayForms` (model/).
// Does NOT: hold logic or make files itself.
// Owner layer: renderer/features/day-forms. Why: moved verbatim from screens/dayForms.ts (Phase 5.3b); opened from Σήμερα and Έντυπα.
// Covering test: test/reports-flow.test.ts, test/reports-phase3.test.ts.
import { dayName, dmy } from '../../../../shared/dates';
import { sigFormOf } from '../../../../shared/sigs';
import type { ExportKind } from '../../../../shared/api';
import { HeadPick } from '../../../entities/doc-head';
import { cx } from '../../../shared/lib/cx';
import type { Check } from '../../../../shared/preflight';
import { Badge, Button, Dialog, Icon, Why } from '../../../shared/ui';
import type { Item } from '../model/items';
import { useDayForms } from '../model/useDayForms';

/** Props of `DayFormsDialog`. */
export interface DayFormsDialogProps {
  onClose: () => void;
}
type Day = ReturnType<typeof useDayForms>;

/** The footer: after a run only «Φάκελος» and «Κλείσιμο»; before it the choice and the two run buttons. */
function dayFormsFoot(d: Day, onClose: () => void) {
  const { items, busy, pick, go, finished } = d;
  if (finished) {
    return (
      <>
        <Button variant="outline" onClick={() => window.api.openFolder('output')}>
          Φάκελος
        </Button>
        <Button data-autofocus="" onClick={onClose}>
          Κλείσιμο
        </Button>
      </>
    );
  }
  return (
    <>
      <Why text={!busy && !pick.length && 'Διάλεξε τουλάχιστον ένα έντυπο'} />
      <Button variant="outline" disabled={!!busy} onClick={onClose}>
        Άκυρο
      </Button>
      <Button
        variant="outline"
        disabled={!!busy || !pick.length}
        why={!busy ? 'Διάλεξε τουλάχιστον ένα έντυπο' : undefined}
        onClick={() => go(true)}
        data-tip="Βγαίνουν τα Excel και ανοίγει η προεπισκόπηση εκτύπωσης του καθενός, το ένα μετά το άλλο. Δεν χρειάζεται Excel."
      >
        {Icon.print}
        {busy === 'print' ? 'Τυπώνονται…' : 'Τύπωσε όλα'}
      </Button>
      <Button
        data-autofocus=""
        disabled={!!busy || !pick.length}
        why={!busy ? 'Διάλεξε τουλάχιστον ένα έντυπο' : undefined}
        onClick={() => go(false)}
      >
        {busy === 'xl'
          ? 'Βγαίνουν…'
          : pick.length === items.length
            ? 'Αποθήκευση όλων σε Excel'
            : 'Αποθήκευση ' + pick.length + ' σε Excel'}
      </Button>
    </>
  );
}

// The warnings of one form in two groups (UX v2 step 3, plan C: «Πρέπει να δεις» and «Για ενημέρωση»): a check that
// changes the paper is shown at once; one that only tells a rule was passed by hand («info») is one closed row.
function checkList(d: Day, it: Item, cs: Check[]) {
  const { busy, show } = d;
  return (
    <ul className="preflight">
      {cs.map((c, k) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the checks have no id; the position is the identity (as before)
        <li key={k} className={c.level === 'err' ? 'is-err' : 'is-warn'}>
          <span className="preflight__ic">{c.level === 'err' ? '✕' : '⚠'}</span>
          <span>{c.text}</span>
          {c.go && (
            <Button size="sm" variant="link" disabled={!!busy} onClick={() => show(it, c)}>
              Πήγαινε εκεί
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** The words after the name of a form: «✓ Έτοιμο», «2 πρέπει να δεις» and «92 για ενημέρωση». */
function statusBadges(must: number, info: number, bad: boolean) {
  if (bad) return <Badge tone="bad">✕ δεν μπορεί να βγει</Badge>;
  return (
    <>
      {must > 0 && <Badge tone="warn">{must + (must === 1 ? ' πρέπει να δεις' : ' πρέπει να δεις')}</Badge>}
      {info > 0 && <Badge>{info} για ενημέρωση</Badge>}
      {!must && !info && <Badge tone="ok">✓ Έτοιμο</Badge>}
    </>
  );
}

/** One form: its tick, its state in words, the checks in two groups and what happened when it ran. */
function dayFormsItem(d: Day, it: Item, i: number) {
  const { today, checks, bad, on, setOn, busy, done, hids, setHids, infoOpen, setInfoOpen } = d;
  const cs = checks[i];
  const dn = done[i];
  const must = cs.filter((c) => !c.info);
  const info = cs.filter((c) => c.info);
  return (
    <section key={it.rep ? it.rep.id : it.kind} className={cx('dayforms__item', !on[i] && 'is-off')}>
      <label className="dayforms__head">
        <input
          type="checkbox"
          className="ui-check"
          checked={on[i] && !bad[i]}
          disabled={bad[i] || !!busy}
          onChange={(e) => setOn((o) => o.map((x, j) => (j === i ? e.target.checked : x)))}
        />
        <b>{it.name}</b>
        <span className="muted">
          {dayName(it.date, today)} {dmy(it.date)}
        </span>
        <span className="dayforms__st">{statusBadges(must.length, info.length, bad[i])}</span>
      </label>
      <HeadPick
        box="dayforms__pick"
        form={it.rep ? 'reports' : it.kind === 'hd' ? 'hd' : sigFormOf(it.kind as ExportKind)}
        own={it.rep?.hdId}
        value={hids[i]}
        onChange={(v) => setHids((h) => ({ ...h, [i]: v }))}
        id={'dfh' + i}
      />
      {must.length > 0 && (
        <div className="dayforms__grp is-must">
          <p className="dayforms__ghd">Πρέπει να δεις πριν βγει · {must.length}</p>
          {checkList(d, it, must)}
        </div>
      )}
      {info.length > 0 && (
        <div className="dayforms__grp">
          <p className="dayforms__ghd">
            Για ενημέρωση · {info.length} <span className="muted">Δεν εμποδίζουν το χαρτί.</span>
            <Button
              size="sm"
              variant="outline"
              aria-expanded={!!infoOpen[i]}
              onClick={() => setInfoOpen((o) => ({ ...o, [i]: !o[i] }))}
            >
              {infoOpen[i] ? 'Κρύψε ▴' : 'Δες ονόματα ▾'}
            </Button>
          </p>
          {infoOpen[i] && checkList(d, it, info)}
        </div>
      )}
      {dn && (
        <p className={cx('dayforms__done', dn !== 'run' && !dn.ok && 'txt-bad')}>
          {dn === 'run' ? 'Βγαίνει…' : (dn.ok ? '✓ ' : '✕ ') + dn.text}
        </p>
      )}
    </section>
  );
}

/** The dialog. While a run is going the close button does nothing. */
export function DayFormsDialog({ onClose }: DayFormsDialogProps) {
  const d = useDayForms(onClose);
  const { items, busy, nWarn } = d;
  return (
    <Dialog
      title="Τα χαρτιά της μέρας"
      description={
        'Η εφαρμογή τα ελέγχει πριν βγουν. Βγάζεις όσα έχουν ✓. ' +
        (nWarn ? 'Αν συνεχίσεις, οι προειδοποιήσεις γράφονται στο Ιστορικό.' : '')
      }
      onClose={busy ? () => {} : onClose}
      size="lg"
      footer={dayFormsFoot(d, onClose)}
    >
      <div className="dayforms">{items.map((it, i) => dayFormsItem(d, it, i))}</div>
    </Dialog>
  );
}
