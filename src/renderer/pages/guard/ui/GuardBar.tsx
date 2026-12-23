// The bar above the seats, the weekend (ΠΣΚ) strip and the «Άδειασε τη μέρα» question of the «Θέσεις» tab.
// Purpose: `guardBar`, `weekendStrip`, `clearDialog`, `phaseDialog`, plain functions called as `{guardBar(G)}` (not components, so the
//   render count is the one the screen always had).
// Does NOT: hold state (model/useGuard.ts) or place anybody (the commands are the old ones).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); same markup, text nodes and
//   commands.
// Covering test: test/screens-main.test.ts.
import { dm, dow } from '../../../../shared/dates';
import { isOutsAll, type Phase } from '../../../../shared/domain';
import { holName, isHol } from '../../../../shared/rules';
import { cx } from '../../../shared/lib/cx';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { Badge, Button, Dialog } from '../../../shared/ui';
import { PhaseSelect } from '../../../features/duty-blocks';
import { breakClosed } from '../model/breaksView';
import { emptyOn } from '../model/guardView';
import type { Guard } from '../model/useGuard';
import { fillWeekend } from '../model/guardTexts';
import { phaseAsk } from '../model/phaseAsk';
import { MonthSelect } from './MonthSelect';

// Autofill and «Συμπλήρωσε τον μήνα…»: the part of the bar that stays when it sticks (the banner and the note row scroll away).
function fillButtons(G: Guard) {
  const { afWhy, autofill, fr, people, setMonthOpen } = G;
  return (
    <span className="gb-stuck">
      <Button size="sm" disabled={!!afWhy} why={afWhy} onClick={autofill}>
        Συμπλήρωσε αυτόματα{fr.tag}
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={!people.length}
        why={!people.length ? 'Δεν έχουν μπει στρατιώτες (μενού Στρατιώτες)' : ''}
        onClick={() => setMonthOpen(true)}
        data-tip="Γεμίζει τις κενές θέσεις πολλών ημερών, μία μέρα μετά την άλλη"
      >
        Συμπλήρωσε τον μήνα…
      </Button>
    </span>
  );
}

/** The bar: form, holiday and month; when it sticks also day, empty count, next empty, autofill and «Συμπλήρωσε τον μήνα…». */
export function guardBar(G: Guard) {
  const { state, date, phase, empty, posts, locked, stuck, nextEmpty, mon, dayBreaks } = G;
  return (
    <div className={cx('guard__bar', stuck && 'is-stuck')}>
      <span className="gb-stuck">
        <b>
          {dow(date)} {dm(date)}
        </b>
      </span>
      <PhaseSelect value={phase} onChange={(v: Phase) => v !== phase && G.setPhaseTo(v)} prefix="ΦΡΟΥΡΑ " />
      {empty.length ? (
        <Badge tone="bad">
          {empty.length} {empty.length === 1 ? 'κενή' : 'κενές'} από {posts.length}
        </Badge>
      ) : (
        <Badge tone={dayBreaks.length && !locked ? 'warn' : 'ok'}>
          {dayBreaks.length && !locked ? 'Πλήρης · ⚠ ' + dayBreaks.length : 'Πλήρης'}
        </Badge>
      )}
      {!locked && empty.length > 0 && (
        <Button
          size="sm"
          variant="outline"
          className="gb-keep"
          onClick={nextEmpty}
          data-tip="Πάει στην επόμενη κενή θέση και ανοίγει την επιλογή ατόμου (πλήκτρο Ν)"
        >
          Επόμενη κενή
        </Button>
      )}
      {fillButtons(G)}
      <span className="guard__rules">
        {isHol(state.settings, date) && (
          <Badge tone="warn" data-tip="Μετρά ως αργία στον έλεγχο υπηρεσιών">
            Αργία: {holName(state.settings, date)}
          </Badge>
        )}
      </span>
      <span className="gb-mon">
        <span className="gb-mon__lbl" data-tip="Από ποιον μήνα μετρά τις υπηρεσίες (στήλη Είδ./Σύν. και σειρά)">
          Μετρά:
        </span>
        <MonthSelect m={mon} width="150px" small={true} />
      </span>
    </div>
  );
}

/** «Να αδειάσει η …;» question; nothing while it is not asked. */
export function clearDialog(G: Guard) {
  const { run, toast, undoMark, date, g, clearAsk, setClearAsk } = G;
  if (!clearAsk) return null;
  return (
    <Dialog
      role="alertdialog"
      title={'Να αδειάσει η ' + dow(date) + ' ' + dm(date) + ';'}
      onClose={() => setClearAsk(false)}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={() => setClearAsk(false)}>
            Όχι
          </Button>
          <Button
            variant="destructive"
            onClick={async () => {
              setClearAsk(false);
              if (await run({ t: 'clearDay', date }, false))
                toast({ text: 'Άδειασαν οι θέσεις ' + dow(date) + ' ' + dm(date), actions: [undoMark()] });
            }}
          >
            Ναι, άδειασέ τη
          </Button>
        </>
      }
    >
      <p style={{ margin: 0 }}>
        Βγαίνουν και οι <b>{Object.values(g).filter(Boolean).length}</b> από τις θέσεις αυτής της μέρας (μένουν κενές).
        Μπορείς να το αναιρέσεις αμέσως μετά.
      </p>
    </Dialog>
  );
}

/** «Αλλαγή σε <ΦΑΣΗ>;»: the duty form changes for EVERY day, so it is asked first (P-191); nothing while it is not asked. */
export function phaseDialog(G: Guard) {
  const { run, state, date, phaseTo, setPhaseTo } = G;
  if (!phaseTo) return null;
  const q = phaseAsk(state.settings, date, phaseTo);
  return (
    <Dialog
      role="alertdialog"
      title={q.title}
      onClose={() => setPhaseTo(null)}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={() => setPhaseTo(null)}>
            Άκυρο
          </Button>
          <Button
            onClick={() => {
              setPhaseTo(null);
              run({ t: 'setPhase', phase: phaseTo });
            }}
          >
            {q.yes}
          </Button>
        </>
      }
    >
      <p style={{ margin: 0 }}>{q.text}</p>
    </Dialog>
  );
}

/** «Εξοδούχοι ΠΣΚ» with its header choice. */
function pskOuts({ state, xb, ex, hpPo }: Guard, psk: NonNullable<Guard['psk']>) {
  const outsAll = isOutsAll(state.settings);
  return (
    <>
      {hpPo.nodeAt('psk')}
      <Button
        size="sm"
        variant="ghost"
        disabled={!!xb}
        onClick={() => ex('outsPsk', psk[0], 'οι εξοδούχοι του ΠΣΚ', false, undefined, hpPo.take())}
        data-tip={
          'Εξοδούχοι' +
          (outsAll ? ' (όλη η δύναμη)' : '-παραμένοντες') +
          ' για τις τρεις μέρες, ένα φύλλο ανά μέρα' +
          (outsAll ? ' (στην «Όλη η δύναμη» δύο: σελίδα 1 οι εξοδούχοι, σελίδα 2 η υπόλοιπη δύναμη)' : '') +
          '. Η μορφή αλλάζει από τους Εξοδούχους.'
        }
      >
        {xb === 'outsPsk' ? 'Δημιουργία…' : 'Εξοδούχοι ΠΣΚ'}
      </Button>
    </>
  );
}

/** The Friday–Sunday strip: empty seats per day and the buttons that fill and export the three days. */
export function weekendStrip(G: Guard) {
  const { state, today, psk, people, unlocked, xb, ex, fr, hpPf } = G;
  if (!psk) return null;
  const pskEmpty = (d: string) => emptyOn(state, d);
  const noneEmpty = psk.every((d) => !pskEmpty(d));
  return (
    <div className="psk">
      <div>
        <b>Φρουρά ΠΣΚ</b>
        <small>
          {psk
            .map(
              (d) =>
                dow(d) +
                ' ' +
                dm(d) +
                ': ' +
                (pskEmpty(d)
                  ? pskEmpty(d) + (pskEmpty(d) === 1 ? ' κενή' : ' κενές')
                  : G.breakCount(d)
                    ? breakClosed(G.breakCount(d))
                    : 'πλήρης'),
            )
            .join(' · ')}
        </small>
      </div>
      <span className="psk__acts">
        <Button
          size="sm"
          variant="outline"
          disabled={!people.length || noneEmpty || psk.some((d) => d < today && !unlocked[d])}
          why={
            !people.length
              ? 'Δεν έχουν μπει στρατιώτες (μενού Στρατιώτες)'
              : noneEmpty
                ? 'Δεν υπάρχουν κενές θέσεις στο ΠΣΚ'
                : 'Μια μέρα του ΠΣΚ πέρασε: ξεκλείδωσέ τη πρώτα'
          }
          onClick={() =>
            fillWeekend(
              G,
              psk,
              psk.filter((d) => pskEmpty(d)),
            )
          }
          data-tip="Γεμίζει Παρασκευή, Σάββατο και Κυριακή μαζί. Οι κανόνες (ανάπαυση, νούμερα, ΣΚ) ισχύουν και ανάμεσα στις τρεις μέρες."
        >
          Συμπλήρωση ΠΣΚ{fr.tag}
        </Button>
        {hpPf.nodeAt('psk')}
        <Button
          size="sm"
          variant="outline"
          disabled={!!xb}
          onClick={() => ex('frouraPsk', psk[0], 'η ΦΡΟΥΡΑ του ΠΣΚ', false, undefined, hpPf.take())}
          data-tip="Ένα Excel με τρία φύλλα: Παρ, Σαβ, Κυρ"
        >
          {xb === 'frouraPsk' ? 'Δημιουργία…' : 'Αποθήκευση σε Excel ΠΣΚ'}
        </Button>
        {dutyShows(state.settings).outs && pskOuts(G, psk)}
      </span>
    </div>
  );
}
