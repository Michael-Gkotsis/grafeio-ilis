/*
 * Entry of the design system's components/bundle.js: the real components of src/renderer/shared/ui, unchanged.
 *
 * Purpose: every preview card of the design system draws the component the app draws, with the app's CSS
 *   (components/bundle.css = the renderer's built CSS), so a card can never show a look the app does not have.
 * Does NOT: hold any look or logic of its own, except `DemoStore`: a store with made-up data and a navigation that goes
 *   nowhere, for the parts that read them (the date and time fields, GoLink, LegendDialog). Built by
 *   scripts/ds/bundle.mjs.
 * Owner: architecture (build tooling). Covering test: none (built and checked by npm run ds:export).
 */
import type { ReactNode } from 'react';
import { NavCtx, type Nav } from '../../src/renderer/shared/model/nav';
import { StoreCtx, type StoreValue } from '../../src/renderer/shared/model/store';
import { emptyState } from '../../src/shared/domain';
import { addDays, today } from '../../src/shared/dates';

export {
  ActiveFilter,
  Alert,
  BackLine,
  Badge,
  Button,
  Caps,
  Card,
  ChoiceField,
  Combo,
  DateBar,
  DateField,
  DateRangeField,
  Dialog,
  emptyNote,
  GoLink,
  Icon,
  Kbd,
  KpiStrip,
  LegendDialog,
  Logo,
  MonthField,
  MonthGrid,
  MoreMenu,
  NextStep,
  PageHeader,
  PaperDock,
  RangeField,
  Segmented,
  Select,
  SettingList,
  SettingRow,
  Sheet,
  SheetNav,
  Strip,
  Switch,
  Tabs,
  TimeField,
  ToastItem,
  UnsavedDialog,
  ValueText,
  VirtualList,
  Why,
} from '../../src/renderer/shared/ui';

export {
  BarList,
  BarTable,
  ChartFrame,
  ColumnChart,
  DotPlot,
  LineChart,
  MonthMap,
  PieChart,
  SmallMultiples,
  StatTile,
} from '../../src/renderer/shared/ui/charts';

// why: GoLink and LegendDialog read the app's navigation; on a card a link goes nowhere
const demoNav = new Proxy({ view: 'today' }, { get: (t, k) => (k in t ? t[k as 'view'] : () => {}) }) as unknown as Nav;

/** A store with an empty unit and today's date, and a navigation that goes nowhere, for the cards that read them. */
export function DemoStore({ children }: { children?: ReactNode }) {
  const day = today();
  const value = { state: emptyState(), audit: [], today: day, tomorrow: addDays(day, 1) } as unknown as StoreValue;
  return (
    <StoreCtx.Provider value={value}>
      <NavCtx.Provider value={demoNav}>{children}</NavCtx.Provider>
    </StoreCtx.Provider>
  );
}
