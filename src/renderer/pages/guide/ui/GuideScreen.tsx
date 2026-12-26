// Screen «Βοήθεια»: how each job is done, step by step, with the areas on the left and a search over all of it. The
// older topics (guideText.ts) stay as «Τι σημαίνει» of their area. Loaded when opened, like Ρυθμίσεις.
// Purpose: `GuideScreen` (header with the search box, the area list and the page), also opened by the top bar
//   «Βοήθεια», F1 and topic links in other screens.
// Does NOT: hold state (model/useGuide.ts) or a text (help/areas, guideText.ts).
// Owner layer: renderer/pages/guide. Why: @decision Michael approved the mockup of «Βοήθεια».
// Covering test: test/help-screen.test.ts, test/screens-settings-guide.test.ts, test/guide.test.ts.
import { PageHeader } from '../../../shared/ui';
import { useGuide } from '../model/useGuide';
import { AreaNav } from './AreaNav';
import { AreaView, FrontView, TaskView } from './JobViews';
import { SearchView } from './SearchView';
import { TopicView } from './TopicView';

/** The question of the search box. */
const ASK = 'Τι θέλεις να κάνεις;';

/** The «Βοήθεια» page. */
export function GuideScreen() {
  const model = useGuide();
  const { q, setQ, page, searching } = model;
  return (
    <div className="guide">
      <PageHeader title="Βοήθεια">
        <input
          type="search"
          className="ui-input guide__search"
          aria-label={ASK}
          placeholder={ASK}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </PageHeader>
      <div className="guide__grid">
        <AreaNav model={model} />
        <div className="guide__body">
          {searching ? (
            <SearchView model={model} />
          ) : page.kind === 'front' ? (
            <FrontView model={model} />
          ) : page.kind === 'area' ? (
            <AreaView model={model} area={page.area} />
          ) : page.kind === 'task' ? (
            <TaskView model={model} task={page.task} back={page.area} />
          ) : (
            <TopicView model={model} topic={page.topic} area={page.area} />
          )}
        </div>
      </div>
    </div>
  );
}
