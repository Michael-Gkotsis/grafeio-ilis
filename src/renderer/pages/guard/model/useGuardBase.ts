// The first hooks of the «Υπηρεσίες» screen: store, navigation, the day, the tab and the dialog flags.
// Purpose: `useGuardBase`, the «Μετρά για 1» question, the context hooks, the day on screen, the tab, the «Κανόνες» flag, the Ctrl+K opening and the
//   «Ποιος κάνει τι» person; plus what is read from the state for that day (seats, blocks, empty seats).
// Does NOT: place anybody (model/useGuardActions.ts) or draw (ui/).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); hook order is unchanged
//   (store, toast, nav, media, export, busy, header pickers, tab, rules, fill rooms, Ctrl+K effect, who).
// Covering test: test/screens-main.test.ts, test/guard-page-view.test.ts.
import { aboveOn, isFromAbove } from '../../../../core/duty/fromAbove';
import { useContext, useEffect, useState } from 'react';
import { blocksOf } from '../../../../shared/domain';
import { postsOn, seatMap } from '../../../../shared/rules';
import { useExport, useExportBusy, useNav, useShownDay, useStore } from '../../../shared/model';
import { useMedia, useToast } from '../../../shared/ui';
import { useHeadPick } from '../../../entities/doc-head';
import { useFillRooms } from '../../../features/fill-rooms';
import { useDutyOnce } from '../../../features/duty-once';
import { usePaper } from '../../../widgets/sources-alert';
import { GuardTabCtx } from './guardTab';

/** Ctrl+K and link values of `gopen` that open a part of the tab «Ρύθμιση» (the value is the route parameter `gset`). */
const SETUP_GOPEN: Record<string, string | undefined> = {
  rules: 'rules',
  order: 'order',
  hours: 'hours',
  blocks: 'blocks',
  hol: 'hol',
};

/**
 * Ctrl+K and the links: opens a tab straight away, a part of the tab «Ρύθμιση» (the rules, the hours, the services, the
 * holidays: PA.6b), the duty totals of a period (`totals`) or the duties by hand (both on the check tab). The route parameter is consumed at once, so Back does not
 * reopen it.
 */
function useGopen(nav: ReturnType<typeof useNav>, setTab: (tab: string) => void, setHandOpen: (open: boolean) => void) {
  useEffect(() => {
    const o = nav.params.gopen;
    if (!o) return;
    const part = SETUP_GOPEN[o];
    nav.set(part ? { gopen: undefined, gset: part } : { gopen: undefined, ...(o === 'totals' && { gview: 'per' }) });
    if (part) setTab('setup');
    else if (o === 'totals') setTab('check');
    else if (o === 'hand') {
      setTab('check');
      setHandOpen(true);
    } else setTab(o === 'si' || o === 'stat' ? 'sistat' : o);
  }, [nav.params.gopen]); // eslint-disable-line react-hooks/exhaustive-deps
}

/**
 * Store, navigation, the day and the small state of the screen.
 * @returns the context (`once`, `state`, `run`, `today`, `undoMark`, `toast`, `nav`, `mobile`, `ex`, `xb`), the day (`date`,
 *   `setDate`), the tab (`tab`, `setTab`, `rules`, `setRules`, `who`, `setProf`) and the day's data (`g`, `seatless`, `above`,
 *   `posts`, `pm`, `blocks`, `phase`, `empty`, `printed`)
 */
export function useGuardBase() {
  // «Μετρά για 1» (main #414): first, as in main's GuardScreen
  const once = useDutyOnce();
  const { state, run, today, undoMark, lastText } = useStore();
  const toast = useToast();
  const nav = useNav();
  const mobile = useMedia('(max-width: 767px)');
  const ex = useExport();
  const xb = useExportBusy();
  // The header picker of each export (Επικεφαλίδες εγγράφων): the day's ΦΡΟΥΡΑ, the weekend ΦΡΟΥΡΑ and the weekend outs.
  const hpF = useHeadPick('froura');
  const hpPf = useHeadPick('froura');
  const hpPo = useHeadPick('outs');
  const date = useShownDay(nav.params.guardDate);
  const setDate = (d: string) => nav.set({ guardDate: d });
  // L4.3: the page holds the tab when it wraps the body (`GuardScreen`), so it knows which tabs read the pools
  const lifted = useContext(GuardTabCtx);
  const own = useState('posts');
  const [tab, setTab] = lifted ?? own;
  const [rules, setRules] = useState(false);
  const fr = useFillRooms();
  const [handOpen, setHandOpen] = useState(false); // «Υπηρεσίες του μήνα με το χέρι» (main #420)
  useGopen(nav, setTab, setHandOpen);
  // «Ποιος κάνει τι»: the tab, with only the soldier when you come from a name (the key starts it again).
  const [who, setWho] = useState<{ pid: number | null; n: number }>({ pid: null, n: 0 });
  const setProf = (pid: number) => {
    setWho((w) => ({ pid: pid >= 0 ? pid : null, n: w.n + 1 }));
    setTab('who');
  };
  const g = state.guards[date] || {};
  // Duties with `x` come from the unit above and have their own read-only card (L4.5).
  const seatless = (state.dutyLog?.[date] || []).filter((e) => !isFromAbove(e));
  const above = aboveOn(state, date);
  const posts = postsOn(state.settings, date);
  const pm = seatMap(state);
  const blocks = blocksOf(state.settings) || state.settings.blocks;
  const phase = state.settings.phase || 'sven';
  const empty = posts.filter((x) => !g[x.k]);
  const printed = usePaper('froura', date).rec?.at;
  return {
    once,
    handOpen,
    setHandOpen,
    state,
    run,
    lastText,
    today,
    undoMark,
    toast,
    nav,
    mobile,
    ex,
    xb,
    hpF,
    hpPf,
    hpPo,
    date,
    setDate,
    tab,
    setTab,
    rules,
    setRules,
    fr,
    who,
    setProf,
    g,
    seatless,
    above,
    posts,
    pm,
    blocks,
    phase,
    empty,
    printed,
  };
}

/** What {@link useGuardBase} returns. */
export type GuardBase = ReturnType<typeof useGuardBase>;
