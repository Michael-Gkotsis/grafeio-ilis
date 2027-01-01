// Screen «Οπλισμός»: everyone in strength with a weapon number, rack and position written straight into the row, and
// the log of weapons going out of and back into the rack.
// Purpose: `WeaponsScreen`, route `weapons`; tab «Όπλα ανά άτομο» is head, tools line, filter line, table and bottom bar;
//   tab «Κινήσεις» is `MovesView`.
// Does NOT: hold state (model/useWeapons.ts), hold the rules (model/view.ts, model/look.ts) or build the Excel (main).
// Owner layer: renderer/pages/weapons. Why: moved from screens/weapons.ts (Phase 6); new look step 1 (1/1/2027).
//   Michael, 17/10: the weapon number left the soldier's card for its own
//   screen. Michael, 18/10: exit and entry of weapons with reason and time, one button per row or tick many.
// Covering test: test/screens-main.test.ts, test/perf.test.ts, test/weapons-page-view.test.ts,
//   test/weapons-look-screen.test.ts.
import { Tabs, useMedia } from '../../../shared/ui';
import { WeaponInDialog, WeaponOutDialog } from '../../../features/weapon-move';
import { useScope } from '../../../shared/model';
import { lazy, Suspense } from 'react';
import { useWeapons } from '../model/useWeapons';
import { askDialog } from './AskDialog';
import { CountLine } from './CountLine';
import { Dock, PaperButtons } from './Dock';
import { MovesView } from './MovesView';
import { RegistryView } from './registry/RegistryView';
import { ToolsLine } from './ToolsLine';
import { WeaponsHead } from './WeaponsHead';
import { WeaponTable } from './WeaponTable';
import { WeaponsOfficeRow } from './WeaponsOfficeRow';
import { WeaponsTotal } from './WeaponsTotal';
import { shownTabs } from '../../../shared/lib/shown';

// the κάτοψη and its drawing are a chunk of their own: the first file and the list page do not grow
const PlanMode = lazy(async () => ({ default: (await import('./plan/PlanMode')).PlanMode }));
const DrawView = lazy(async () => ({ default: (await import('./plan/DrawView')).DrawView }));

/** The «Οπλισμός» page: of a total or an office below it is counts only. */
export function WeaponsScreen() {
  const { office, all } = useScope();
  return office || all ? <WeaponsTotal /> : <OwnWeapons />;
}

function OwnWeapons() {
  const s = useWeapons();
  const { nav, date, today, tab, armedN, secN, outN, info, pm } = s;
  // a narrow window has no room for the count of the first tab: it would push the day to a second line
  const narrow = useMedia('(max-width: 1100px)');
  const { outFor, setOutFor, outReason, outHint, setOutHint, setLastReason, setSel, setOnlySel, inFor, setInFor } = s;
  const tabs = (
    <Tabs
      value={tab}
      onChange={(v: string) => nav.set({ wtab: v })}
      items={shownTabs(s.state.settings, 'weapons', [
        { value: 'weapons', label: 'Όπλα ανά άτομο' + (narrow ? '' : ' (' + (armedN + secN) + ')') },
        { value: 'moves', label: 'Κινήσεις' + (outN ? ' · εκτός ' + outN : '') },
        { value: 'mitroo', label: 'Μητρώο όπλων' },
        { value: 'yliko', label: 'Υλικό' },
      ])}
    />
  );
  // Μητρώο όπλων and Υλικό: the same head, then their own rows (ui/registry/)
  if (tab === 'mitroo' || tab === 'yliko')
    return <RegistryView mode={tab === 'yliko' ? 'material' : 'weapon'} tabs={tabs} />;
  const draw = tab === 'weapons' ? nav.params.wpdraw : undefined;
  if (draw)
    return (
      <Suspense fallback={null}>
        <DrawView key={draw} s={s} what={draw} />
      </Suspense>
    );
  return (
    <div className="wscreen">
      <WeaponsHead tabs={tabs} day={{ date, onChange: (d) => nav.set({ wdate: d === today ? null : d }) }} />
      <WeaponsOfficeRow />
      {tab === 'moves' ? (
        <MovesView date={date} info={info} pm={pm} outN={outN} paper={<PaperButtons s={s} />} />
      ) : (
        <>
          <ToolsLine s={s} />
          {nav.params.wview === 'plan' ? (
            <Suspense fallback={null}>
              <PlanMode s={s} />
            </Suspense>
          ) : (
            <>
              <CountLine s={s} />
              <WeaponTable s={s} />
            </>
          )}
          <Dock s={s} />
        </>
      )}
      {outFor && (
        <WeaponOutDialog
          pids={outFor}
          reason={outReason}
          hint={outHint}
          onClose={() => {
            setOutFor(null);
            setOutHint('');
          }}
          onDone={(r: string) => {
            if (r) setLastReason(r);
            setSel(new Set());
            setOnlySel(false);
          }}
        />
      )}
      {inFor && <WeaponInDialog ids={inFor} onClose={() => setInFor(null)} onDone={() => setSel(new Set())} />}
      {askDialog(s)}
    </div>
  );
}
