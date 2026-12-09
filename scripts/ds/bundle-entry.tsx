/*
 * Entry of the design system's components/bundle.js: the real components of src/renderer/shared/ui, unchanged.
 *
 * Purpose: every preview card of the design system draws the component the app draws, with the app's CSS
 *   (components/bundle.css = the renderer's built CSS), so a card can never show a look the app does not have.
 * Does NOT: hold any look or logic of its own, except `DemoStore`: a store with made-up data for the fields that
 *   read the store (DateField, TimeField, MonthField, DateRangeField). Built by scripts/ds/bundle.mjs.
 * Owner: architecture (build tooling). Covering test: none (built and checked by npm run ds:export).
 */
import type { ReactNode } from 'react';
import { StoreCtx, type StoreValue } from '../../src/renderer/shared/model/store';
import { emptyState } from '../../src/shared/domain';
import { addDays, today } from '../../src/shared/dates';

export {
  Alert,
  Badge,
  Button,
  Card,
  ChoiceField,
  Combo,
  DateField,
  DateRangeField,
  Dialog,
  Kbd,
  MonthField,
  RangeField,
  Segmented,
  Select,
  Switch,
  Tabs,
  TimeField,
  ToastItem,
  Why,
} from '../../src/renderer/shared/ui';

/** A store with an empty unit and today's date, for the previews of the fields that read the store. */
export function DemoStore({ children }: { children?: ReactNode }) {
  const day = today();
  const value = { state: emptyState(), audit: [], today: day, tomorrow: addDays(day, 1) } as unknown as StoreValue;
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}
