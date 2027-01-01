// The widget «Σημειώσεις»: the open notes, late reminders first.
//
// Purpose: `NotesWidget`, sizes `m` and `l` (two columns when there is room). The small size is a number
//   (ui/SmallWidget.tsx).
// Does NOT: list or order anything itself (model/notesToday.ts) or edit a note: a press opens «Σημειώσεις».
// Owner layer: renderer/pages/today. Covering test: test/today-new-widgets.test.ts.
import { useMemo } from 'react';
import type { WidgetSize } from '../../../../core/model/todayPage';
import { cx } from '../../../shared/lib/cx';
import { isShown } from '../../../shared/lib/shown';
import { Button, Card } from '../../../shared/ui';
import { notesToday } from '../model/notesToday';
import type { useToday } from '../model/useToday';

const LIMIT: Record<string, number> = { m: 6, l: 12 };

export function NotesWidget({ t, size }: { t: ReturnType<typeof useToday>; size: WidgetSize }) {
  const { state, today, nav } = t;
  const rows = useMemo(
    () => notesToday(state, today),
    [state.notes, state.people, state.cadreList, state.settings, today], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const open = isShown(state.settings, 'notes');
  const limit = LIMIT[size] ?? LIMIT.m;
  return (
    <Card
      flush={true}
      title="Σημειώσεις"
      actions={
        open && (
          <Button size="sm" variant="ghost" onClick={() => nav.go('notes')}>
            Σημειώσεις
          </Button>
        )
      }
    >
      {rows.length ? (
        <div className={'twn twn--' + size}>
          <ul className="twn__rows">
            {rows.slice(0, limit).map((r) => (
              <li key={r.id} className="twn__row">
                <button type="button" className="twn__note" onClick={() => nav.go('notes')}>
                  <span className="twn__text">{r.text}</span>
                  {(r.rem || r.who) && (
                    <span className="twn__meta">
                      {r.rem && <span className={cx(r.late && 'twn__late')}>{r.rem}</span>}
                      {r.who && <span>{r.who}</span>}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {rows.length > limit && <p className="note twn__more">Και άλλες {rows.length - limit} στις Σημειώσεις.</p>}
        </div>
      ) : (
        <div className="empty">Καμία ανοιχτή σημείωση.</div>
      )}
    </Card>
  );
}
