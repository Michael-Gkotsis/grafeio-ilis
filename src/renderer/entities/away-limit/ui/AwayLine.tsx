// The line of the legal limit under an απόσπαση or διάθεση, with the tick of the decision.
// Purpose: `AwayLine` draws `awayView` and the «ΦΕΚ» link.
// Does NOT: count (model/awayView.ts) or save: the window passes `onMore` and writes the mark with its own command.
// Owner layer: renderer/entities/away-limit. Covering test: test/away-limits-ui.test.ts.
import type { AppState } from '../../../../core/model/state';
import { FekLink, useStore } from '../../../shared/model';
import { awayView, type AwayAsk } from '../model/awayView';

/** Props of {@link AwayLine}. */
export interface AwayLineProps extends AwayAsk {
  /** The state without the record the window corrects. */
  state: AppState;
  onMore: (more: boolean) => void;
}

/** Nothing when the view has no line and no tick. */
export function AwayLine({ state, onMore, ...ask }: AwayLineProps) {
  const { today } = useStore();
  const v = awayView(state, ask, today);
  if (!v.lines.length && !v.tick) return null;
  return (
    <div className="awl">
      {v.lines.map((l) => (
        <div key={l.text} className={'awl__line' + (l.warn ? ' awl__line--warn' : '')}>
          <span>{l.text}</span> <FekLink id="apsDays" tipOnly />
        </div>
      ))}
      {v.tick && (
        <label className="awl__tick">
          <input type="checkbox" className="ui-check" checked={ask.more} onChange={(e) => onMore(e.target.checked)} />
          {v.tick}
        </label>
      )}
    </div>
  );
}
