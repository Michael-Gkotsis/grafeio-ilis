// «Σήμερα», the first screen: counts, the tasks of the day, who is away and what ends.
// Purpose: `TodayScreen`, the only screen the app loads before it can show anything (routes.ts keeps it eager).
// Does NOT: hold state (model/useToday.ts), hold the rules (model/view.ts) or draw the cards (ui/TodayCards.tsx).
// Owner layer: renderer/pages/today. Why: moved from screens/today.ts (Phase 6); htm became TSX with the same markup,
//   text nodes, keys and hook order. The parts are plain functions called as `{part(x)}`, not components, so the
//   React render counts stay as they were.
// Covering test: test/screens-main.test.ts (HTML snapshot), test/notes.test.ts (note reminders on the screen),
//   test/today-page-view.test.ts.
import { useState } from 'react';
import { DayFormsDialog } from '../../../features/day-forms';
import { SendDialog } from '../../../features/org-send';
import { RestoredNote } from '../../../features/restore-backup';
import { SourcesAlert, useSourceStatus } from '../../../widgets/sources-alert';
import { Alert, PageHeader } from '../../../shared/ui';
import { dutyStartOf } from '../../../../shared/domain';
import { awayText } from '../../../../shared/rules';
import { HK, UNIT } from '../../../../shared/unit';
import { isShown } from '../../../shared/lib/shown';
import { useOrg, useReadOnly } from '../../../shared/model';
import { childDone, childTasks } from '../model/readOnly';
import { useToday } from '../model/useToday';
import { todayDone } from '../model/done';
import { donePaper, paperTasks } from '../model/paperTasks';
import { brokenTask } from '../model/brokenTask';
import { orgTask } from '../model/orgTask';
import { endRows, todaySub, todayTasks } from '../model/view';
import { isUnit } from '../../../../shared/mode';
import { TodayMoves } from '../../../features/unit-moves';
import { doNowTiles } from './TodayTiles';
import { ToParentCard } from './ToParentCard';
import { awayCard, endsCard, kolCard, newsCard, onboarding, returnsCard, tasksCard } from './TodayCards';

/** One number box; when its screen is hidden the number stays, without a click (main #421). */
function kpiBox(l: string, n: number, fn: () => void, tone?: string, tip?: string, clickable = true) {
  const cls = 'kpi' + (tone ? ' kpi--' + tone : '');
  const body = (
    <>
      <span className="kpi__l">{l}</span>
      <span className="kpi__n">{n}</span>
    </>
  );
  if (!clickable)
    return (
      <div className={cls + ' kpi--static'} data-tip={tip}>
        {body}
      </div>
    );
  return (
    <button type="button" className={cls} data-tip={tip} onClick={fn}>
      {body}
    </button>
  );
}

/** The «Σήμερα» page. */
export function TodayScreen() {
  const t = useToday();
  const { org: ownOrg, sentAt } = useOrg();
  // a child office shown read only: the own «send to parent» card and job are not its business
  const ro = useReadOnly();
  const org = ro ? null : ownOrg;
  const [sending, setSending] = useState(false);
  const { state, today, tomorrow, boot, nav, usb, forms, setForms, due, pm, c, empty, kol, wOut, scan } = t;
  const made = useSourceStatus().forms;
  if (!c.total) return onboarding(state, nav);
  // What must be done today (numbered) and what merely ends
  const rules = brokenTask(isShown(state.settings, 'guard') ? t.broken : 0, today, nav); // seats against a rule: first
  const tasks = childTasks(ro, [
    ...rules,
    ...orgTask(org, sentAt, today, () => setSending(true)),
    ...paperTasks(made, today, tomorrow, (f) => void window.api.printFile(f)),
    ...todayTasks({ state, pm, today, tomorrow, empty, due, boot, nav, usb, maint: t.maint, cgaps: t.cgaps }),
  ]);
  const done = childDone(
    ro,
    todayDone({ state, today, tomorrow, paper: donePaper(made, tomorrow), lastUsb: boot.lastUsb ?? undefined, usbIsDue: due, nav, usb }),
  );
  const ends = endRows(scan, t.endTxt);
  // hidden screens (Ρυθμίσεις › Οθόνες και καρτέλες, main #421): their buttons and tasks leave, their numbers stay
  const sh = (view: string, tab?: string) => isShown(state.settings, view, tab);
  const kpi = (l: string, n: number, fn: () => void, tone?: string, tip?: string, view?: string) =>
    kpiBox(l, n, fn, tone, tip, !view || sh(view));
  return (
    <div>
      <PageHeader title="Σήμερα" sub={todaySub(today, tasks.length, empty, dutyStartOf(state.settings))} />
      {!ro && boot.dataFallback && (
        <Alert tone="warn">
          <span>
            <b>Τα δεδομένα είναι στο προφίλ του χρήστη</b> ({boot.dataDir}), όχι δίπλα στο GrafeioIlis.exe. Αν
            μεταφέρεις την εφαρμογή σε άλλο PC, πάρε μαζί και αυτόν τον φάκελο, ή κάνε «Αντίγραφο σε USB».
          </span>
        </Alert>
      )}
      {!ro && <RestoredNote from={boot.restoredFrom} />}
      {!ro && <SourcesAlert />}
      <div className="cols">
        <div className="today__main">
          {tasksCard(tasks, done)}
          {doNowTiles({
            declare: () => nav.declare({}),
            forms: () => setForms(true),
            outs: () => nav.go('outs', { outDate: today }),
            hkai: () => nav.go('hkai', { hkaiDate: today }),
            showOuts: sh('outs'),
            showHkai: sh('hkai'),
            readOnly: ro,
          })}
          <section className="today__sec" aria-label="Η Ίλη τώρα">
            <h2 className="today__hd">{UNIT().nom === 'Λόχος' ? 'Ο Λόχος' : 'Η Ίλη'} τώρα</h2>
            <div className="kpis">
              {kpi(
                'Στρατιώτες',
                c.total,
                () => nav.go('people', { filter: 'all' }),
                undefined,
                'Στρατιώτες σε δύναμη. Η ' + HK() + ' μετρά και τα στελέχη, με τις 08:00',
              )}
              {kpi(
                'Παρόντες',
                c.present - kol.minus.length,
                () => nav.go('strength', { strengthDate: today, svCat: 'present' }),
                undefined,
                'Χωρίς τους απόντες και τους κωλυόμενους που αφαιρούνται (' + kol.minus.length + '), όπως η Δύναμη',
                'strength',
              )}
              {kpi(
                'Απόντες',
                c.absent,
                () => nav.go('strength', { strengthDate: today, svCat: 'away' }),
                undefined,
                (awayText(c) || 'Κανείς') + '. Κάθε άτομο μία φορά. Ιατρικά σε ισχύ: ' + scan.nRec,
                'strength',
              )}
              {kpi(
                'Εξοδούχοι',
                c.counts.OUT + c.counts.DN,
                () => nav.go('outs', { outDate: today }),
                undefined,
                c.counts.OUT + ' έξοδος · ' + c.counts.DN + ' ΔΝ',
                'outs',
              )}
              {wOut > 0 &&
                sh('weapons', 'moves') &&
                kpi(
                  'Όπλα εκτός',
                  wOut,
                  () => nav.go('weapons', { wtab: 'moves', wmoves: 'open' }),
                  'warn',
                  'Όπλα εκτός οπλοβαστού τώρα, κινήσεις και ένοπλες υπηρεσίες: οι ίδιοι που μετράει ο Οπλισμός. Πάτα για να δεις ποιοι και γιατί',
                )}
              {kpi(
                'Κενές αύριο',
                empty,
                () => nav.go('guard', { guardDate: tomorrow }),
                empty ? 'bad' : 'ok',
                undefined,
                'guard',
              )}
            </div>
          </section>
        </div>
        {awayCard(t)}
      </div>
      <div className="cols cols--b">
        {kol.man.length > 0 && kolCard(t)}
        {t.away.length > 0 && returnsCard(t)}
        {org?.parent && <ToParentCard org={org} sentAt={sentAt} today={today} onSend={() => setSending(true)} />}
        {isUnit(t.state.settings) && <TodayMoves />}
        {ends.length > 0 && endsCard(t, ends)}
        {t.news.length > 0 && newsCard(t)}
      </div>
      {forms && <DayFormsDialog onClose={() => setForms(false)} />}
      {sending && org && <SendDialog org={org} onClose={() => setSending(false)} />}
    </div>
  );
}
