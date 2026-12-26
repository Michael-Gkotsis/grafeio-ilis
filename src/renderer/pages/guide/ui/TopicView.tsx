// One reference topic of «Τι σημαίνει» (guideText.ts): the older text of the guide, unchanged.
// Purpose: `TopicView` = back link to its area, title, «Άνοιξε: …», the text and previous / next of the same area.
// Does NOT: parse the markup (Body.tsx).
// Owner layer: renderer/pages/guide. Why: moved from GuideScreen.
// Covering test: test/screens-settings-guide.test.ts, test/guide.test.ts.
import type { GuideTopic } from '../../../guideText';
import type { HelpArea } from '../../../help';
import { hkText } from '../../../help/view';
import { placeShown } from '../../../shared/lib/sectionRules';
import { Button } from '../../../shared/ui';
import type { GuideModel } from '../model/useGuide';
import { Body, Pager } from './Body';

interface TopicProps {
  model: GuideModel;
  topic: GuideTopic;
  area: HelpArea | undefined;
}

/** The article of a topic. */
export function TopicView({ model, topic, area }: TopicProps) {
  const { nav, boot, state, view, mark, open } = model;
  const go = topic.go && placeShown(state.settings, topic.go.view, topic.go.params) ? topic.go : null;
  // previous / next stay inside the area
  const topics = area ? model.refs(area) : [topic];
  return (
    <article className="ui-card guide__card" aria-labelledby="guide-title">
      {area && (
        <button type="button" className="guide__link guide__back" onClick={() => open({ area: area.id })}>
          ‹ {hkText(area.title)}
        </button>
      )}
      <div className="guide__head">
        <h2 id="guide-title" className="guide__title">
          {hkText(view.title(topic.id, topic.title))}
        </h2>
        {go && (
          <Button variant="outline" size="sm" onClick={() => nav.go(go.view, go.params)}>
            Άνοιξε: {hkText(go.label)}
          </Button>
        )}
      </div>
      {topic.id === 'about' && (
        <dl className="kv guide__kv">
          <dt>Έκδοση</dt>
          <dd>{boot.version}</dd>
          <dt>Δεδομένα</dt>
          <dd>{boot.dataDir}</dd>
          <dt>Έντυπα που βγαίνουν</dt>
          <dd>{state.settings.outputDir || boot.outputDir}</dd>
        </dl>
      )}
      <Body topic={topic} open={(id) => open({ topic: id })} view={view} mark={mark} />
      <Pager id={topic.id} open={(id) => open({ topic: id })} topics={topics} />
    </article>
  );
}
