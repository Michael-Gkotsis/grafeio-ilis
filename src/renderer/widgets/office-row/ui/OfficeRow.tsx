// The row of office buttons under the header of a page of a total: «Όλη η Μονάδα 535 · 1η ΙΛΗ 146 · …».
//
// Purpose: `OfficeRow` draws the lines of model/rows.ts; a press changes the office scope and keeps the screen.
// Does NOT: load a copy (app/ScopeProvider.tsx) or know what a page counts (the page passes `count`).
// Owner layer: renderer/widgets/office-row. Why: every screen that adds up the offices filters them the same way.
// Nothing is drawn for an office with nothing below it, on a desk that is not the main one, or before any office has sent.
// Covering test: test/office-row.test.ts.
import { useEffect, useMemo } from 'react';
import { isMainDesk, mergeList, officeFinder, withCopy, type OrgFile } from '../../../../core/org';
import type { AppState } from '../../../../shared/domain';
import { keptRoute, shownScope, useNav, useOrg, useScope, useStore } from '../../../shared/model';
import { cx } from '../../../shared/lib/cx';
import type { CountOffices, OfficeCounts } from '../model/counts';
import { officeRows, type OfficeChip } from '../model/rows';

export interface OfficeRowProps {
  /** What this page counts for each office. Keep it stable (module level or `useMemo`). */
  count: CountOffices;
}

/** The offices that have anybody, out of the joined state. */
function presentIn(joined: AppState | undefined): Set<string> {
  if (!joined?.joined) return new Set();
  const find = officeFinder(joined.joined);
  return new Set([
    ...joined.people.map((p) => find.ofPid(p.id)),
    ...(joined.cadreList ?? []).map((c) => find.ofCid(c.id)),
  ]);
}

const drawn = (org: OrgFile | null): org is OrgFile =>
  !!org && org.children.length > 0 && isMainDesk(org) && withCopy(mergeList(org)).length > 0;

/**
 * The counts of the kept joined state. While the own office is shown its number is counted from its live state, which may
 * have changed since the joined one was read.
 */
function useCounts(org: OrgFile | null, shown: string | null, count: CountOffices) {
  const { allState, loadAll } = useScope();
  const { state } = useStore();
  useEffect(() => {
    void loadAll?.();
  }, [loadAll]);
  const kept = useMemo(() => (allState ? count(allState) : undefined), [allState, count]);
  const present = useMemo(() => presentIn(allState), [allState]);
  const own = shown === null ? org?.self.id : undefined;
  const live = useMemo(() => {
    const part = own ? allState?.joined?.parts.find((p) => p.own) : undefined;
    if (!part) return undefined;
    return count({ ...state, joined: { ...allState!.joined!, parts: [part] } }).get(part.id) ?? 0;
  }, [own, allState, state, count]);
  const counts: OfficeCounts | undefined = live === undefined ? kept : new Map(kept).set(own!, live);
  return { counts, present };
}

export function OfficeRow({ count }: OfficeRowProps) {
  const { org } = useOrg();
  const scope = useScope();
  const nav = useNav();
  const shown = shownScope(scope.office, !!scope.all, scope.root);
  const { counts, present } = useCounts(org, shown, count);
  if (!drawn(org)) return null;
  const press = (c: OfficeChip) => {
    if (!c.pressed) scope.setScope(c.to, keptRoute(c.to, nav.view, nav.params));
  };
  return (
    <div className="officerow">
      {officeRows({ org, shown, present, counts }).map((line, depth) => (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset would add its border to a row of buttons
        <div
          key={line[0].key}
          className={cx('officerow__line', depth > 0 && 'officerow__line--under')}
          role="group"
          aria-label="Γραφείο"
        >
          {line.map((c) => (
            <button key={c.key} type="button" className="ui-chip" aria-pressed={c.pressed} onClick={() => press(c)}>
              {c.label}
              {c.n !== undefined && <span className="cnt">{c.n}</span>}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
