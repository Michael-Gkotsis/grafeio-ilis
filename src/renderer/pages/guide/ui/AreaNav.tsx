// The list on the left of «Βοήθεια»: «Κάθε μέρα» and the areas.
// Purpose: `AreaNav`; the area of the open page is marked.
// Does NOT: choose the page (model/useGuide.ts).
// Owner layer: renderer/pages/guide. Why: split from GuideScreen.
// Covering test: test/help-screen.test.ts.
import { hkText } from '../../../help/view';
import type { GuideModel } from '../model/useGuide';

/** One button for each page of the top level. */
export function AreaNav({ model }: { model: GuideModel }) {
  const { page, areas, open, searching } = model;
  const current = searching ? undefined : page.kind === 'front' ? 'day' : (page.area?.id ?? 'day');
  const button = (id: string, title: string) => (
    <button
      key={id}
      type="button"
      aria-current={current === id ? 'page' : undefined}
      onClick={() => open({ area: id })}
    >
      {hkText(title)}
    </button>
  );
  return (
    <nav className="guidenav" aria-label="Θέματα">
      {button('day', 'Κάθε μέρα')}
      <hr className="guidenav__sep" />
      {areas.map((a) => button(a.id, a.title))}
    </nav>
  );
}
