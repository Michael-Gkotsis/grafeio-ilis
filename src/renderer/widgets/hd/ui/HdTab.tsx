// «ΗΚΑΙ › Ημερήσια Διαταγή» (Michael, 3/11): fills from the duties and the day's changes, you write only what the app
//   does not know.
// Purpose: `HdTab`: comes out as Word (ready or your own template) or as a print; each line is changed or removed only
//   here, the ΗΚΑΙ does not change.
// Does NOT: fill the document (shared/hd.ts does), write the Word file (main/hdDocx.ts does) or hold the state
//   (model/useHd.tsx).
// Owner layer: renderer/widgets/hd. Why: moved verbatim from screens/hd.ts (Phase 6.0); the «Καταστάσεις» hub drops it
//   in as one piece.
// Covering test: test/screens-main.test.ts, test/hd.test.ts, test/screens-dialogs-forms.test.ts.
import { lowerOrd } from '../../../../shared/text';
import type { ChangeEvent } from 'react';
import { dayName, dm } from '../../../../shared/dates';
import { HD_SECTIONS, hdDefaultDay, hdPageHtml } from '../../../../shared/hd';
import { sigsText, type Sig } from '../../../../shared/sigs';
import { HK } from '../../../../shared/unit';
import { SigsDialog } from '../../../features/sigs-edit';
import { cx } from '../../../shared/lib/cx';
import {
  Alert,
  Button,
  Card,
  Combo,
  DateBar,
  Dialog,
  Icon,
  NextStep,
  PageHeader,
  PaperDock,
  type ValueEvent,
} from '../../../shared/ui';
import { useHd, type HdModel } from '../model/useHd';
import { KEEP_SIGS_TEXT, hdUpper } from '../model/view';
import { Lines } from './Lines';
import { Preview } from './Preview';

type ComboEvent = ChangeEvent<HTMLInputElement> | ValueEvent;

/** The fields the app could not fill and the user must write: the three organs of the service. */
function missingOf(m: HdModel): string[] {
  const { doc } = m;
  return [
    ['ΑΥΔΜ', doc.aydm],
    ['Δ/Ν', doc.dn],
    ['ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ', doc.ilxos],
  ].flatMap(([k, v]) => (v?.trim() ? [] : [k]));
}

/** Where the value of a field came from, in words. */
const fromTxt = (v: string, auto: string, src: string) =>
  v ? (auto && v === auto ? 'από ' + src : 'το έγραψες εσύ') : 'δεν βρέθηκε· γράψε το';

/** Title, the day bar and the two notices («κρατιέται όπως βγήκε» / «αλλαγές που δεν έχουν βγει»). */
function hdHead(m: HdModel) {
  const { date, today, nav, setEdit, days, saved, dirty, again } = m;
  const gaps = missingOf(m);
  return (
    <>
      <PageHeader
        title={'Ημερήσια Διαταγή της ' + dm(date) + '/' + date.slice(0, 4)}
        sub="Γεμίζει μόνη της από τις υπηρεσίες και τις μεταβολές της μέρας. Γράφεις μόνο ό,τι δεν ξέρει η εφαρμογή."
      >
      </PageHeader>
      <div className="toolbar">
        <DateBar
          value={date}
          onChange={(d: string) => {
            setEdit(null);
            nav.set({ hdDate: d === hdDefaultDay(today) ? undefined : d });
          }}
          days={days}
          note={(d: string) => (d === date && gaps.length ? 'λείπουν ' + gaps.length + (gaps.length === 1 ? ' πεδίο' : ' πεδία') : null)}
        />
        <span className="muted">{dayName(date, today)} · μεταβολές της μέρας</span>
      </div>
      {saved && !dirty && (
        <Alert tone="info">
          Αυτή η Ημερήσια Διαταγή έχει βγει και κρατιέται όπως βγήκε, ακόμα κι αν αλλάξουν τα δεδομένα.{' '}
          <Button variant="link" onClick={again}>
            Ξανά από τα δεδομένα
          </Button>
        </Alert>
      )}
      {dirty && (
        <Alert tone="warn">
          Αλλαγές που δεν έχουν βγει ακόμα (μόνο εδώ, η {HK()} δεν αλλάζει).{' '}
          <Button variant="link" onClick={again}>
            Άκυρο, ξανά από τα δεδομένα
          </Button>
        </Alert>
      )}
    </>
  );
}

/** «Όργανα υπηρεσίας»: ΑΥΔΜ, Δ/Ν and ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ, each a field that says where its value came from. */
function organsCard(m: HdModel) {
  const { state, names, doc, auto, set } = m;
  const unit = state.settings.unitName ? ' ' + lowerOrd(state.settings.unitName.toUpperCase()) : '';
  const rows: { key: 'aydm' | 'dn' | 'ilxos'; name: string; src: string; ph?: string }[] = [
    { key: 'aydm', name: 'ΑΥΔΜ', src: 'το προηγούμενο έγγραφο', ph: 'π.χ. από άλλη μονάδα' },
    { key: 'dn', name: 'Δ/Ν' + unit, src: 'τις Υπηρεσίες στελεχών' },
    { key: 'ilxos', name: 'ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ', src: 'το προηγούμενο έγγραφο' },
  ];
  return (
    <Card title="Όργανα υπηρεσίας">
      {rows.map((r) => (
        // biome-ignore lint/a11y/noLabelWithoutControl: the Combo input is inside the label
        <label key={r.key} className={cx('hd__f', !doc[r.key]?.trim() && 'is-missing')}>
          <span>
            {r.name} <small>· {fromTxt(doc[r.key], auto[r.key], r.src)}</small>
          </span>
          <Combo
            className="ui-input"
            options={names}
            value={doc[r.key]}
            onChange={(e: ComboEvent) => set({ [r.key]: hdUpper(e.target.value) })}
            placeholder={r.ph || 'Γράψε ή διάλεξε στέλεχος…'}
          />
        </label>
      ))}
    </Card>
  );
}

/** The banner: how many fields the user must write, with a button to the first; or that all are written. */
function missingBanner(m: HdModel) {
  const gaps = missingOf(m);
  if (!gaps.length) return <NextStep tone="ok" title="Όλα τα πεδία που γράφεις εσύ είναι γραμμένα" />;
  return (
    <NextStep
      tone="warn"
      title={'Λείπουν ' + gaps.length + (gaps.length === 1 ? ' πεδίο' : ' πεδία') + ' που γράφεις εσύ'}
      actions={
        <Button onClick={() => document.querySelector<HTMLElement>('.hd__f.is-missing input')?.focus()}>
          Πήγαινε στο πρώτο
        </Button>
      }
    >
      {gaps.join(', ')}. Όλα τα άλλα μπήκαν μόνα τους.
    </NextStep>
  );
}

/** The dock «Το χαρτί»: the three buttons of every paper, with Word in place of Excel, and the signatures. */
function hdDock(m: HdModel) {
  const { date, busy, go, setSigs, setPrev, sigList, hp } = m;
  const gaps = missingOf(m);
  return (
    <PaperDock
      title={'ΔΙΑΤΑΓΗ ' + dm(date)}
      status={gaps.length ? 'Λείπουν ' + gaps.length + (gaps.length === 1 ? ' πεδίο' : ' πεδία') : 'Έτοιμη'}
      tone={gaps.length ? 'bad' : 'ok'}
    >
      {hp.node}
      <Button variant="outline" size="sm" onClick={() => setPrev(true)}>
        {Icon.eye}Δες το χαρτί
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => go(true)}
        data-tip="Ανοίγει την προεπισκόπηση εκτύπωσης, όπως στα Excel, χωρίς Word"
      >
        {Icon.print}Εκτύπωση
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => go(false)}
        data-tip="Βγαίνει .docx και ανοίγει στο Word. Κρατιέται όπως βγήκε"
      >
        {busy ? 'Δημιουργία…' : 'Αποθήκευση σε Word'}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setSigs(true)} data-tip={'Υπογραφή: ' + sigsText(sigList)}>
        Υπογραφές στο χαρτί…
      </Button>
    </PaperDock>
  );
}

/** The two cards of changes: officers («Μεταβολές αξιωματικών») and soldiers («Μεταβολές οπλιτών»). */
function changeCards(m: HdModel) {
  const { doc, setSec } = m;
  return (
    <>
      <Card title="Μεταβολές αξιωματικών">
        {HD_SECTIONS.map((n, i) => (
          <Lines
            key={n}
            label={i + 1 + '. ' + n}
            lines={doc.ax[i] || []}
            from={i === 2 ? 'από Στελέχη' : undefined}
            onChange={(l: string[]) => setSec('ax', i, l)}
          />
        ))}
      </Card>
      <Card title="Μεταβολές οπλιτών">
        {HD_SECTIONS.map((n, i) => (
          <Lines
            key={n}
            label={i + 1 + '. ' + n}
            lines={doc.op[i] || []}
            from={i < 4 ? 'από ' + HK() : undefined}
            onChange={(l: string[]) => setSec('op', i, l)}
          />
        ))}
      </Card>
    </>
  );
}

/** Τμήμα 2 (public material) and Τμήμα 3 (payroll): free text that starts from the previous order. */
function sectionCards(m: HdModel) {
  const { doc, set } = m;
  return (
    <>
      <Card title="Τμήμα 2 · Καταλογισμός δημόσιου υλικού">
        <textarea
          className="ui-input hd__ta"
          rows={3}
          aria-label="Τμήμα 2"
          value={doc.t2}
          placeholder="Ø"
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => set({ t2: hdUpper(e.target.value) })}
        />
      </Card>
      <Card title="Τμήμα 3 · Μισθοδοσία">
        <textarea
          className="ui-input hd__ta"
          rows={3}
          aria-label="Τμήμα 3"
          value={doc.t3}
          placeholder="Ø"
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => set({ t3: hdUpper(e.target.value) })}
        />
        <p className="note" style={{ marginBottom: 0 }}>
          Τα Τμήματα 2 και 3 ξεκινούν από την προηγούμενη Ημερήσια Διαταγή.
        </p>
      </Card>
    </>
  );
}

/** «Πρότυπο Word»: the ready template of the app or your own .docx with tags. */
function templateCard(m: HdModel) {
  const { tpl, pickTpl, run } = m;
  return (
    <Card title="Πρότυπο Word">
      <p className="note" style={{ marginTop: 0 }}>
        {tpl ? (
          <>
            Δικό σου πρότυπο: <b>{tpl.name}</b>.
          </>
        ) : (
          'Χρησιμοποιείται το έτοιμο πρότυπο της εφαρμογής (όπως το έγγραφό σου).'
        )}{' '}
        Δικό σου .docx με ετικέτες, π.χ. <code>{'{ΗΜΕΡΟΜΗΝΙΑ}'}</code>, <code>{'{ΟΠ3}'}</code>: δες τη λίστα στον Οδηγό.
      </p>
      <Button variant="outline" size="sm" onClick={pickTpl}>
        Δικό μου πρότυπο Word…
      </Button>{' '}
      {tpl && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            run(
              { t: 'setSettings', settings: { hdTpl: undefined }, text: 'πρότυπο Ημερήσιας Διαταγής: πίσω στο έτοιμο' },
              false,
            )
          }
        >
          Πίσω στο έτοιμο
        </Button>
      )}
    </Card>
  );
}

/** «Υπογραφές στο χαρτί…»: saves the signatures for the next times when asked, then comes out. */
function sigsDialog(m: HdModel) {
  const { state, run, sigList, setSigs, go, hp } = m;
  return (
    <SigsDialog
      title="Ημερήσια Διαταγή"
      form="hd"
      headId={hp.headId}
      initial={sigList}
      keepText={KEEP_SIGS_TEXT}
      onClose={() => setSigs(false)}
      onGo={async (l: Sig[], keep: boolean, pr: boolean, hid?: string) => {
        if (keep)
          await run(
            {
              t: 'setSettings',
              settings: { sigs: { ...(state.settings.sigs || {}), hd: l } },
              text: 'υπογραφή Ημερήσιας Διαταγής: ' + sigsText(l),
            },
            false,
          );
        go(pr, keep ? undefined : l, hid);
      }}
    />
  );
}

export function HdTab() {
  const m = useHd();
  const { narrow, tags, prev, setPrev, sigs, view } = m;
  const pageHtml = (fs: number) => hdPageHtml(tags, fs, view);
  return (
    <div>
      {hdHead(m)}
      {missingBanner(m)}
      <div className={cx('hd', !narrow && 'hd--wide')}>
        <div className="hd__left">
          {organsCard(m)}
          {changeCards(m)}
          {sectionCards(m)}
          {templateCard(m)}
        </div>
        {!narrow && (
          <div className="hd__right">
            <button type="button" className="hd__zoom" data-tip="Μεγάλη προεπισκόπηση" onClick={() => setPrev(true)}>
              <Preview html={pageHtml(9)} />
            </button>
          </div>
        )}
      </div>
      {prev && (
        <Dialog size="lg" title="Το χαρτί" onClose={() => setPrev(false)}>
          <Preview html={pageHtml(12)} />
        </Dialog>
      )}
      {sigs && sigsDialog(m)}
      {hdDock(m)}
    </div>
  );
}
