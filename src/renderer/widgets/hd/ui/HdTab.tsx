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
import { HD_SECTIONS, hdGaps, hdPageHtml, type HdSource } from '../../../../shared/hd';
import { sigsTextFor, type Sig } from '../../../../shared/sigs';
import { WEEK_OFF } from '../../../../shared/unit';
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
  OpenDayNote,
  PageHeader,
  PaperDock,
  type ValueEvent,
} from '../../../shared/ui';
import { useHd, type HdModel } from '../model/useHd';
import { KEEP_SIGS_TEXT, focusFirstMissing, dnPrevWords, fromWords, hdSays, hdUpper, missingWord } from '../model/view';
import { Lines } from './Lines';
import { OwnWordNote } from './OwnWordNote';
import { Preview } from './Preview';
import { FreeLineCard, TemplateCard } from './TemplateCard';

type ComboEvent = ChangeEvent<HTMLInputElement> | ValueEvent;

/** The fields the app could not fill and the user must write: the three organs of the service. */
const missingOf = (m: HdModel): string[] => hdGaps(m.doc, WEEK_OFF());

/** Title, the day bar and the two notices («κρατιέται όπως βγήκε» / «αλλαγές που δεν έχουν βγει»). */
function hdHead(m: HdModel) {
  const { date, today, nav, setEdit, days, saved, dirty, again } = m;
  const gaps = missingOf(m);
  const say = hdSays(m.state.settings);
  return (
    <>
      <PageHeader title={'Ημερήσια Διαταγή της ' + dm(date) + '/' + date.slice(0, 4)} sub={say.sub}></PageHeader>
      <div className="toolbar">
        <DateBar
          value={date}
          onChange={(d: string) => {
            setEdit(null);
            nav.set({ hdDate: d === m.open.day ? undefined : d });
          }}
          days={days}
          note={(d: string) => (d === date && gaps.length ? missingWord(gaps.length).toLowerCase() : null)}
        />
        <span className="muted">{dayName(date, today)} · μεταβολές της μέρας</span>
      </div>
      <OpenDayNote value={date} onToday={() => nav.set({ hdDate: today })} />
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
          {'Αλλαγές που δεν έχουν βγει ακόμα ' + say.kept + '.'}{' '}
          <Button variant="link" onClick={again}>
            Άκυρο, ξανά από τα δεδομένα
          </Button>
        </Alert>
      )}
    </>
  );
}

/** Where a value came from, after its name; nothing when there is nothing to say. */
const sourceNote = (words: string) =>
  words ? (
    <>
      {' '}
      <small>· {words}</small>
    </>
  ) : null;

/** «Όργανα υπηρεσίας»: ΑΥΔΜ, Δ/Ν and ΙΛΧΟΣ / ΛΓΟΣ ΕΒΔΟΜΑΔΟΣ (`WEEK_OFF`), each a field that says where its value came from. */
function organsCard(m: HdModel) {
  const { state, names, doc, auto, sources, set } = m;
  const unit = state.settings.unitName ? ' ' + lowerOrd(state.settings.unitName.toUpperCase()) : '';
  // the words follow what `hdAuto` really read: today's «Υπηρεσίες στελεχών», or an earlier order (P-115 a)
  const rows: { key: 'aydm' | 'dn' | 'ilxos'; name: string; ph?: string; src: HdSource | undefined; prev: string }[] = [
    { key: 'aydm', name: 'ΑΥΔΜ', ph: 'π.χ. από άλλη μονάδα', src: sources.aydm, prev: 'το προηγούμενο έγγραφο' },
    { key: 'dn', name: 'Δ/Ν' + unit, src: m.dnSrc.dn, prev: dnPrevWords(m.dnSrc.dnFrom, m.today) },
    { key: 'ilxos', name: WEEK_OFF(), src: sources.ilxos, prev: 'την προηγούμενη διαταγή της εβδομάδας' },
  ];
  const { roster } = hdSays(state.settings);
  return (
    <Card title="Όργανα υπηρεσίας">
      {rows.map((r) => (
        // biome-ignore lint/a11y/noLabelWithoutControl: the Combo input is inside the label
        <label key={r.key} className={cx('hd__f', !doc[r.key]?.trim() && 'is-missing')}>
          <span>
            {r.name}
            {sourceNote(fromWords(doc[r.key], auto[r.key], r.src, roster, r.prev))}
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
      title={missingWord(gaps.length) + ' που γράφεις εσύ'}
      actions={<Button onClick={() => focusFirstMissing()}>Πήγαινε στο πρώτο</Button>}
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
      status={gaps.length ? missingWord(gaps.length) : 'Έτοιμη'}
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
      <Button variant="ghost" size="sm" onClick={() => setSigs(true)} data-tip={'Υπογραφή: ' + sigsTextFor(m.state.settings, sigList)}>
        Υπογραφές στο χαρτί…
      </Button>
    </PaperDock>
  );
}

/** The two cards of changes: officers («Μεταβολές αξιωματικών») and soldiers («Μεταβολές οπλιτών»). */
function changeCards(m: HdModel) {
  const { doc, setSec, state } = m;
  const say = hdSays(state.settings);
  return (
    <>
      <Card title="Μεταβολές αξιωματικών">
        {HD_SECTIONS.map((n, i) => (
          <Lines
            key={n}
            label={i + 1 + '. ' + n}
            lines={doc.ax[i] || []}
            from={i >= 1 && i <= 3 ? say.officersFrom : undefined}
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
            from={i < 4 ? say.menFrom : undefined}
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
      saveText="Αποθήκευση σε Word"
      onClose={() => setSigs(false)}
      onGo={async (l: Sig[], keep: boolean, pr: boolean, hid?: string) => {
        if (keep)
          await run(
            {
              t: 'setSettings',
              settings: { sigs: { ...(state.settings.sigs || {}), hd: l } },
              text: 'υπογραφή Ημερήσιας Διαταγής: ' + sigsTextFor(state.settings, l),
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
  const pageHtml = (fs: number) => hdPageHtml(tags, fs, view, WEEK_OFF());
  // with the unit's own Word the picture is still the form of the app: say so, and offer the real file (P-087)
  const ownNote = m.tpl ? <OwnWordNote name={m.tpl.name} busy={m.busy} onOpen={() => m.go(false)} /> : null;
  return (
    <div>
      {hdHead(m)}
      {missingBanner(m)}
      <div className={cx('hd', !narrow && 'hd--wide')}>
        <div className="hd__left">
          {organsCard(m)}
          <TemplateCard m={m} />
          {changeCards(m)}
          <FreeLineCard m={m} />
          {sectionCards(m)}
        </div>
        {!narrow && (
          <div className="hd__right">
            {ownNote}
            <button type="button" className="hd__zoom" data-tip="Μεγάλη προεπισκόπηση" onClick={() => setPrev(true)}>
              <Preview html={pageHtml(9)} />
            </button>
          </div>
        )}
      </div>
      {prev && (
        <Dialog size="lg" title="Το χαρτί" onClose={() => setPrev(false)}>
          {ownNote}
          <Preview html={pageHtml(12)} />
        </Dialog>
      )}
      {sigs && sigsDialog(m)}
      {hdDock(m)}
    </div>
  );
}
