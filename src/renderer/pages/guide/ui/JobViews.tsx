// The pages of the jobs: the front page («Κάθε μέρα»), an area with its groups and one job step by step.
// Purpose: `FrontView`, `AreaView`, `TaskView`.
// Does NOT: split a job text (help/view.ts) or draw the steps list (features/help-steps).
// Owner layer: renderer/pages/guide. Why: split from GuideScreen.
// Covering test: test/help-screen.test.ts.
import type { ReactNode } from 'react';
import { Named, StepList } from '../../../features/help-steps';
import { DAILY, type HelpArea, type HelpTask } from '../../../help';
import { hkText, jobSteps, openGroups, openJobs } from '../../../help/view';
import { useHelpSteps } from '../../../shared/model';
import { Alert, Button } from '../../../shared/ui';
import type { GuideModel } from '../model/useGuide';

interface LinksProps {
  tasks: HelpTask[];
  onOpen: (task: HelpTask) => void;
}

/** The names of some jobs, each a link to its page. */
function Links({ tasks, onOpen }: LinksProps) {
  return (
    <ul className="guide__list">
      {tasks.map((t) => (
        <li key={t.id}>
          <button type="button" className="guide__link" onClick={() => onOpen(t)}>
            {hkText(t.title)}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** A group: its name on the left, its links on the right. */
const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="guide__group">
    <h3>{hkText(title)}</h3>
    {children}
  </div>
);

/** The jobs of every day. */
export function FrontView({ model }: { model: GuideModel }) {
  const tasks = openJobs(DAILY, model.state.settings);
  return (
    <div className="ui-card guide__card">
      <h2 className="guide__title">Κάθε μέρα</h2>
      <ol className="steps">
        {tasks.map((t) => (
          <li key={t.id}>
            <button type="button" className="guide__link" onClick={() => model.open({ area: 'day', task: t.id })}>
              {hkText(t.title)}
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The groups of jobs of an area, then «Τι σημαίνει» with its reference topics. */
export function AreaView({ model, area }: { model: GuideModel; area: HelpArea }) {
  const refs = model.refs(area);
  return (
    <div className="ui-card guide__card">
      <h2 className="guide__title">{hkText(area.title)}</h2>
      {openGroups(area, model.state.settings).map((g) => (
        <Group key={g.title} title={g.title}>
          <Links tasks={g.tasks} onOpen={(t) => model.open({ area: area.id, task: t.id })} />
        </Group>
      ))}
      {refs.length > 0 && (
        <Group title="Τι σημαίνει">
          <ul className="guide__list">
            {refs.map((r) => (
              <li key={r.id}>
                <button type="button" className="guide__link" onClick={() => model.open({ topic: r.id })}>
                  {hkText(model.view.title(r.id, r.title))}
                </button>
              </li>
            ))}
          </ul>
        </Group>
      )}
    </div>
  );
}

interface TaskProps {
  model: GuideModel;
  task: HelpTask;
  /** Where «back» leads; none = the front page. */
  back: HelpArea | undefined;
}

/** One job: steps, result, warning, «Άνοιξε: …» and the other jobs of its group. */
export function TaskView({ model, task, back }: TaskProps) {
  const steps = useHelpSteps();
  const { nav, state } = model;
  const text = jobSteps(task.body);
  const area = back?.id ?? 'day';
  const groups = back ? openGroups(back, state.settings) : [];
  const group = groups.find((g) => g.tasks.some((t) => t.id === task.id));
  const daily = back ? [] : openJobs(DAILY, state.settings);
  const also = (group?.tasks ?? daily).filter((t) => t.id !== task.id);
  const go = task.go;
  return (
    <article className="ui-card guide__card" aria-labelledby="guide-title">
      <button type="button" className="guide__link guide__back" onClick={() => model.open({ area })}>
        ‹ {back ? hkText(back.title) : 'Κάθε μέρα'}
      </button>
      <h2 id="guide-title" className="guide__title">
        {hkText(task.title)}
      </h2>
      <StepList steps={text.steps} />
      {text.result.map((r) => (
        <p key={r}>
          <Named text={r} />
        </p>
      ))}
      {text.warnings.map((w) => (
        <Alert key={w} tone="warn">
          <Named text={w} />
        </Alert>
      ))}
      {go && (
        <div className="guide__go">
          <Button
            onClick={() => {
              steps.show(task.id);
              nav.go(go.view, go.params ?? {});
            }}
          >
            Άνοιξε: {hkText(go.label)}
          </Button>
        </div>
      )}
      {also.length > 0 && (
        <div className="guide__also">
          <h3>{hkText(group?.title ?? 'Κάθε μέρα')}</h3>
          <Links tasks={also} onOpen={(t) => model.open({ area, task: t.id })} />
        </div>
      )}
    </article>
  );
}
