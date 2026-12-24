// The guide «Νέα προβολή»: the four questions of the panel as steps, with the table being made beside them.
//
// Purpose: `Guide`.
// Does NOT: keep the draft (model/useGuide.ts); the four parts and the drawing are those of the page.
// Owner layer: renderer/pages/tableview.
// Why: each press shows in the table at once, so a new user sees what each choice does (@decision Michael).
// Covering test: test/tableview-guide.test.ts.
import { useEffect, useId, useRef } from 'react';
import { VIEW_NAME_MAX, type ViewShare } from '../../../../core/tableview/savedView';
import { sideShown } from '../../../shared/lib/functions';
import { useStore } from '../../../shared/model';
import { Button, Segmented, useEscape } from '../../../shared/ui';
import { chartOf } from '../model/chart';
import { setTurned } from '../model/edit';
import { drawnLook } from '../model/openLook';
import { firstLevel } from '../model/officeTree';
import type { SetupKey } from '../model/useTableview';
import { type GuideModel, LAST_STEP, useGuide } from '../model/useGuide';
import type { Views } from '../model/useViews';
import { Drawn, useGrid } from './Drawn';
import { OwnPanel } from './own/OwnPanel';
import { Question, TabRow } from './SetupPanel';
import { NoSoldiers } from './States';
import { useFill } from './useFill';

const STEPS: SetupKey[] = ['rows', 'cols', 'period', 'view'];

/** A press of Enter on these does their own work. */
const OWN_ENTER = 'input, select, textarea, button, a, summary, [role="listbox"]';

/** «Όνομα προβολής» and, when there is someone to share with, «Ποιος τη βλέπει». */
function NameBlock({ g, onSave }: { g: GuideModel; onSave: () => void }) {
  const id = useId();
  return (
    <>
      <label className="tv__lbl" htmlFor={id}>
        Όνομα προβολής
      </label>
      <input
        id={id}
        className="ui-input tv__gname"
        maxLength={VIEW_NAME_MAX}
        value={g.name}
        aria-invalid={!!g.nameError}
        onChange={(e) => g.setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && onSave()}
      />
      {g.nameError && (
        <p className="tv__err" role="alert">
          {g.nameError}
        </p>
      )}
      {g.choices.length > 1 && (
        <>
          <h3 className="tv__lbl">Ποιος τη βλέπει</h3>
          <Segmented
            label="Ποιος τη βλέπει"
            value={g.share}
            onChange={(v) => g.setShare(v as ViewShare)}
            items={g.choices.map((c) => ({ value: c.id, label: c.label }))}
          />
        </>
      )}
    </>
  );
}

/** The panel of the four steps. */
function Steps({ g, onSave }: { g: GuideModel; onSave: () => void }) {
  const last = g.step === LAST_STEP;
  return (
    <aside className="tv__panel tv__panel--setup tv__panel--guide" aria-label="Βήματα">
      <TabRow
        tab={STEPS[g.step]}
        numbered
        closed={(id) => !g.picked && id !== 'rows'}
        open={(id) => g.go(STEPS.indexOf(id))}
      />
      <div className="tv__pbody" role="tabpanel" aria-labelledby={'tv-tab-' + STEPS[g.step]}>
        <Question
          tab={STEPS[g.step]}
          hand={g.hand}
          chart={g.chart}
          viewId="guide"
          onEditRow={() => undefined}
          onOwn={g.openOwn}
        />
        {last && <NameBlock g={g} onSave={onSave} />}
      </div>
      <div className="tv__pfoot tv__gfoot">
        {g.step > 0 && (
          <Button variant="outline" onClick={() => g.go(g.step - 1)}>
            Πίσω
          </Button>
        )}
        {last ? (
          <Button className="tv__gnext" onClick={onSave}>
            Αποθήκευση
          </Button>
        ) : (
          <Button
            className="tv__gnext"
            disabled={!g.picked}
            why="Διάλεξε πρώτα ποιους"
            onClick={() => g.go(g.step + 1)}
          >
            Επόμενο
          </Button>
        )}
      </div>
    </aside>
  );
}

/** The table or chart of the draft. A press on a heading goes to the step that changes it. */
function GuideTable({ g, grid, cols }: { g: GuideModel } & ReturnType<typeof useGrid>) {
  const { state } = useStore();
  if (!g.picked)
    return (
      <div className="tv__box tv__empty">
        <h2>Διάλεξε ποιους θες να συγκρίνεις</h2>
      </div>
    );
  const { shown } = g.t;
  // the same rule as the page: a table of soldiers with none says so
  const soldiers = g.hand.allOffices ? false : g.def.row.by !== 'thing' && sideShown(state.settings, 'p');
  if (soldiers && !state.people.some((p) => p.active)) return <NoSoldiers />;
  return (
    <Drawn
      t={g.t}
      grid={grid}
      cols={cols}
      chart={g.chart}
      title={g.name}
      label="Η νέα προβολή"
      mark={null}
      ticked={null}
      onHead={() => g.go(1)}
      onRow={() => g.go(0)}
      onOpen={g.lines.toggle}
      onTick={() => undefined}
      onTurn={shown && grid?.rows.length ? () => g.hand.change((d) => setTurned(d, !d.turned)) : undefined}
      onNumber={() => undefined}
    />
  );
}

/** The guide, in place of the page. */
export function Guide({ views, hasOffices }: { views: Views; hasOffices: boolean }) {
  const g = useGuide(views, hasOffices);
  const root = useFill();
  const { grid, cols } = useGrid(g.t.shown, g.lines.open);
  const first = !views.list.length;
  useEscape(g.cancel);
  // why the frame: the heading of the new step is drawn after the step changes
  useEffect(() => {
    root.current?.querySelector<HTMLElement>('.tv__ask')?.focus();
  }, [g.step, !g.own]);
  const onSave = () => {
    const shown = g.t.shown;
    const chart =
      g.chart.on && shown && grid ? chartOf(shown.def, shown.answer, firstLevel(grid), cols, g.chart.look) : null;
    void g.save(chart ? { open: 'chart', chart: drawnLook(chart, g.chart.look) } : undefined);
  };
  // why a listener: the frame is not a control; Enter goes on only where no control takes it
  const onEnter = useRef<(e: KeyboardEvent) => void>(() => undefined);
  onEnter.current = (e) => {
    if (e.key !== 'Enter' || e.defaultPrevented || g.own || (e.target as HTMLElement).closest(OWN_ENTER)) return;
    if (g.step === LAST_STEP) onSave();
    else g.go(g.step + 1);
  };
  useEffect(() => {
    const el = root.current;
    const listen = (e: KeyboardEvent) => onEnter.current(e);
    el?.addEventListener('keydown', listen);
    return () => el?.removeEventListener('keydown', listen);
  }, [root]);
  return (
    <div className="tv" ref={root}>
      <header className="tv__head">
        <h1 className="tv__title">{first ? 'Η πρώτη σου προβολή' : 'Νέα προβολή'}</h1>
        <button type="button" className="tv__link" onClick={g.cancel}>
          Άκυρο
        </button>
      </header>
      <div className="tv__main">
        {g.own ? (
          <OwnPanel key={g.def.row.by + (g.own.id ?? '')} m={g.host} shown={g.t.shown} id={g.own.id} />
        ) : (
          <Steps g={g} onSave={onSave} />
        )}
        <GuideTable g={g} grid={grid} cols={cols} />
      </div>
    </div>
  );
}
