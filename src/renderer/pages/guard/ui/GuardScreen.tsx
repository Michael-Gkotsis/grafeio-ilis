// Screen «Υπηρεσίες»: who is on duty each day: the seats of the form, the check, «Ποιος κάνει τι» and the exceptions.
// Purpose: `GuardScreen`, route `guard`. Tabs Θέσεις · Έλεγχος υπηρεσιών · Ποιος κάνει τι · Εξαιρέσεις · Σ.Ι. και καταστάσεις · Ρύθμιση
//   (PA.6b; and Excel on a narrow screen).
// Does NOT: hold state (model/useGuard.ts), the rules (model/guardView.ts) or the markup of the parts (the other files
//   of ui/, plain functions called as `{part(G)}` so the render count is the one the screen always had).
// Owner layer: renderer/pages/guard. Why: moved from screens/guard.ts (Phase 6); htm became TSX with the same markup,
//   text nodes, keys and hook order. Frozen: key Ν = next empty seat, the seat codes, every `run({ t: … })` command.
// Covering test: test/screens-main.test.ts, test/status-fix.test.ts, test/ux-names.test.ts,
//   test/guard-page-view.test.ts.
import { useMemo, useState } from 'react';
import { addDays, dm, dow } from '../../../../shared/dates';
import { AddBlockDialog } from '../../../features/duty-blocks';
import { OwnStore, PoolStore } from '../../../shared/model';
import { Button, DateBar, OpenDayNote, Tabs } from '../../../shared/ui';
import { pickTab, shownTabs } from '../../../shared/lib/shown';
import { ExportDock, PrintButton, SigsButton, TemplateNote } from '../../../widgets/export';
import { breakPaper } from '../model/breaksView';
import { emptyOn, guardTabs } from '../model/guardView';
import type { Guard } from '../model/useGuard';
import { useGuard } from '../model/useGuard';
import { DutyCheck } from './DutyCheck';
import { SetupTab } from './setup/SetupTab';
import { SistatTab } from './setup/SistatTab';
import { SvcWizardSlot } from './SvcWizardSlot';
import { DutyHandDialog } from './DutyHandDialog';
import { FixedDialog } from './FixedDialog';
import { forceDialog, previewDialog, sheet } from './GuardDialogs';
import { SpreadLine } from './PoolParts';
import { GuardTabCtx, poolTab } from '../model/guardTab';
import { guardHeader } from './GuardHeader';
import { guardMore } from './GuardMore';
import { guardLeft } from './GuardLeft';
import { guardSide } from './GuardSide';
import { openNewAvgRule } from '../model/ruleLink';
import { MonthFillDialog } from './MonthFillDialog';
import { RulesDialog } from './RulesDialog';
import { BreaksDialog } from './BreaksDialog';
import { SeatPickDialog } from './SeatPickDialog';
import { SkipsView } from './SkipsView';
import { stayAskDialog } from './StayAskDialog';
import { WhoDoes } from './WhoDoes';

// The Excel tab of a narrow screen: the sheet with the export, print and signature buttons.
function excelTab(G: Guard) {
  const { date, xb, exportX, hpF } = G;
  return (
    <div className="guard__xl">
      {sheet(G)}
      <div className="toolbar" style={{ marginTop: '10px' }}>
        {hpF.node}
        <Button disabled={!!xb} onClick={exportX}>
          {xb === 'froura' ? 'Δημιουργία…' : 'Αποθήκευση σε Excel'}
        </Button>
        <PrintButton kind="froura" date={date} label="η κατάσταση υπηρεσιών" variant="outline" take={hpF.take} />
        <SigsButton kind="froura" date={date} label="η κατάσταση υπηρεσιών" headId={hpF.headId} take={hpF.take} />
      </div>
      <TemplateNote ids={['froura', 'check']} />
    </div>
  );
}

// A tab that sets up the unit's own men and rules.
function ownTab(G: Guard, cur: string) {
  const { who, date, setProf } = G;
  if (cur === 'skips') return <SkipsView onPerson={setProf} />;
  if (cur === 'who') return <WhoDoes key={who.n} date={date} pid={who.pid} />;
  if (cur === 'sistat') return <SistatTab />;
  return (
    <SetupTab
      onTab={G.setTab}
      onFixed={() => {
        G.setTab('posts');
        G.setFixedOpen('ly');
      }}
    />
  );
}

// What the current tab shows.
function content(G: Guard, cur: string) {
  const { nav, mon, mobile } = G;
  // L4.3: the set-up of the unit's own men and rules reads the plain state (company men belong to their company)
  if (cur === 'skips' || cur === 'who' || cur === 'sistat' || cur === 'setup')
    return <OwnStore>{ownTab(G, cur)}</OwnStore>;
  const check = <DutyCheck onOpen={nav.openPerson} m={mon} onHand={() => G.setHandOpen(true)} />;
  if (mobile) return cur === 'posts' ? guardLeft(G) : cur === 'check' ? check : excelTab(G);
  return cur === 'posts' ? (
    <div className="guard guard--docked">
      {guardLeft(G)}
      {guardSide(G)}
    </div>
  ) : (
    check
  );
}

// The dock «Το χαρτί»: the ΦΡΟΥΡΑ of the day, with the preview, print, Excel and signatures (the old Excel card).
function paperDock(G: Guard) {
  const { date, empty, setPreview, hpF } = G;
  return (
    <ExportDock
      kind="froura"
      date={date}
      label="η κατάσταση υπηρεσιών"
      title={
        <>
          ΦΡΟΥΡΑ {dow(date)} {dm(date)}
        </>
      }
      printName={'ΦΡΟΥΡΑ ' + dow(date) + ' ' + dm(date)}
      status={
        empty.length
          ? 'Με ' + empty.length + (empty.length === 1 ? ' κενή μένει' : ' κενές μένουν') + ' κενό στο Excel'
          : G.dayBreaks.length
            ? breakPaper(G.dayBreaks.length)
            : 'Πλήρης'
      }
      tone={empty.length ? 'bad' : G.dayBreaks.length ? 'warn' : 'ok'}
      onView={() => setPreview(true)}
      pick={hpF}
    />
  );
}

function GuardBody() {
  const G = useGuard();
  const { state, today, date, setDate, tab, setTab, mobile, empty, skipN } = G;
  const { rules, setRules, setFixedOpen, fixedOpen, addOpen, setAddOpen, fr } = G;
  // a hidden tab (Ρυθμίσεις › Οθόνες και καρτέλες) opens the first shown one; «Excel» on the phone always stays
  const tabs = shownTabs(state.settings, 'guard', guardTabs(empty.length, skipN, mobile));
  const cur = pickTab(state.settings, 'guard', !mobile && tab === 'xl' ? 'posts' : tab);
  return (
    <div className="guard__page">
      {guardHeader(G)}
      <div className="guard__tabs">
        <Tabs value={cur} onChange={setTab} items={tabs} />
        {guardMore(G)}
      </div>
      {(cur === 'posts' || (mobile && cur === 'xl')) && (
        <div className="guard__days">
          <DateBar
            value={date}
            onChange={setDate}
            days={[0, 1, 2, 3, 4, 5, 6].map((i) => addDays(today, i))}
            count={(d: string) => emptyOn(state, d)}
            broken={G.breakCount}
          />
          <OpenDayNote value={date} onToday={() => setDate(today)} />
          <SpreadLine text={G.spread} />
        </div>
      )}
      {content(G, cur)}
      {!mobile && cur === 'posts' && paperDock(G)}
      {previewDialog(G)}
      {G.once.dialog}
      {G.sw.node}
      <OwnStore>
        {G.handOpen && <DutyHandDialog ym={G.mon.ym} onClose={() => G.setHandOpen(false)} />}
        {fixedOpen && <FixedDialog block={fixedOpen} onClose={() => setFixedOpen(false)} />}
        {addOpen && <AddBlockDialog onClose={() => setAddOpen(false)} />}
        <SvcWizardSlot />
      </OwnStore>
      {G.monthOpen && (
        <MonthFillDialog
          onClose={() => G.setMonthOpen(false)}
          onDone={(before, after, dates) => G.once.ask(before, after, dates)}
          onRules={() => openNewAvgRule(setRules)}
        />
      )}
      {rules && (
        <RulesDialog
          onClose={() => setRules(false)}
          onTab={setTab}
          onFixed={() => {
            setTab('posts');
            setFixedOpen('ly');
          }}
        />
      )}
      {fr.dialog}
      {forceDialog(G)}
      {G.breaksOpen && <BreaksDialog G={G} />}
      {G.pickK && <SeatPickDialog G={G} k={G.pickK} />}
      {stayAskDialog(G)}
    </div>
  );
}

/** The «Υπηρεσίες» page. A unit with offices below reads the state with their men over it (`PoolStore`, L4.3). */
export function GuardScreen() {
  const [tab, setTab] = useState('posts');
  const held = useMemo(() => [tab, setTab] as const, [tab]);
  // only «Θέσεις» and «Έλεγχος» show the seats with those men: the set-up tabs redraw on the plain state, as fast as before
  return (
    <GuardTabCtx.Provider value={held}>
      <PoolStore on={poolTab(tab)}>
        <GuardBody />
      </PoolStore>
    </GuardTabCtx.Provider>
  );
}
