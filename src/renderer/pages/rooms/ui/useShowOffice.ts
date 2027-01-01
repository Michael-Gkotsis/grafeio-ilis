// Opens «Θάλαμοι» of one office of a total.
//
// Purpose: `useShowOffice` = switch the office scope, keep the day, tab and switch, and open a θάλαμος if given.
// Does NOT: load the copy (app/ScopeProvider.tsx).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-total.test.ts.
import { keptRoute, useNav, useScope } from '../../../shared/model';

/** `to` = the scope id (null = the own office); `rmId` = the θάλαμος that is open there. */
export function useShowOffice(): (to: string | null, rmId?: number | string) => void {
  const nav = useNav();
  const { setScope } = useScope();
  return (to, rmId) => {
    const kept = keptRoute(to, 'rooms', nav.params)!;
    setScope(to, rmId === undefined ? kept : { view: 'rooms', params: { ...kept.params, rmId, rmTab: undefined } });
  };
}
