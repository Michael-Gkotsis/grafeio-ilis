// The title of the page as the button that opens the view switch.
//
// Purpose: `ViewTitle`, on the page with a view and on the page with none.
// Does NOT: open the windows the switch asks for (ui/ListAsks.tsx) or keep the open view (the route does).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-views-screen.test.ts.
import { type ReactNode, useRef } from 'react';
import { useNav } from '../../../shared/model';
import { firstView, type PageView } from '../model/savedViews';
import type { ListActions } from '../model/useViewActions';
import type { Views } from '../model/useViews';
import type { ListAsk } from './ListAsks';
import { ViewSwitch, type ViewAct } from './ViewSwitch';

/** Props of `ViewTitle`. */
export interface ViewTitleProps {
  title: string;
  views: Views;
  /** The id of the open view, '' for none. */
  open: string;
  switching: boolean;
  setSwitching: (on: boolean) => void;
  actions: ListActions;
  onPick: (id: string) => void;
  onFirst: (id: string) => void;
  onAsk: (ask: ListAsk) => void;
  /** Drawn after the title, before the switch. */
  children?: ReactNode;
}

/** The title, what follows it and the switch. */
export function ViewTitle(p: ViewTitleProps) {
  const button = useRef<HTMLButtonElement>(null);
  const nav = useNav();
  const close = () => {
    p.setSwitching(false);
    button.current?.focus();
  };
  const act = (a: ViewAct, on?: PageView) => {
    close();
    if (a === 'new') nav.set({ tvnew: '1' });
    else if (a === 'rename' && on) p.onAsk({ k: 'rename', view: on });
    else if (a === 'delete' && on) p.onAsk({ k: 'delete', view: on });
    else if (a === 'first' && on) p.onFirst(on.id);
    else if (on) void p.actions.copy(on);
  };
  return (
    <div className="tv__titlebox">
      <h1 className="tv__title">
        <button
          type="button"
          ref={button}
          className="tv__view"
          aria-haspopup="dialog"
          aria-expanded={p.switching}
          onClick={() => p.setSwitching(!p.switching)}
        >
          {p.title}
          <span className="tv__chev" aria-hidden="true" />
        </button>
      </h1>
      {p.children}
      {p.switching && (
        <ViewSwitch
          list={p.views.list}
          open={p.open}
          first={firstView(p.views.list, p.views.tvFirst)?.id ?? ''}
          onPick={p.onPick}
          onAct={act}
          onClose={close}
        />
      )}
    </div>
  );
}
