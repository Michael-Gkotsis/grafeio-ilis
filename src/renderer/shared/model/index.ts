// Public API of shared/model: the app-wide contexts that every layer may read (store and navigation).
// The providers that build the values live in app/ (useStoreValue.tsx, useNavValue.ts).
export { StoreCtx, useStore, useAppState, type StoreValue } from './store';
export { NavCtx, useNav, useOpenFrom, type Nav } from './nav';
export type { RouteParams } from './route';
export { ExportBusyCtx, ExportCtx, useExport, useExportBusy, type ExportFn } from './export';
export { ExportProvider } from './ExportProvider';
export { MapOpenCtx, useMapOpen, type MapOpenOpts, type PendingCopy } from './mapOpen';
export { FirstStartCtx, firstStartDue, useFirstStart } from './firstStart';
export { usePrintFile } from './usePrintFile';
export { useUsbCopy } from './useUsbCopy';
export { useLeavesAlways } from './useLeavesAlways';
export { useCapsInput, type CapsInput } from './useCapsInput';
export { useHkaiGap } from './useHkaiGap';
export { useOpenDay, useShownDay } from './useOpenDay';
export { OrgCtx, useOrg, type OrgValue } from './org';
export { useBelowWords, useOfficeKinds, useOfficeNoun, useShownOffice, useShownUnit } from './useUnitWords';
export { useClashes } from './useClashes';
export { manyOffices, useManyOffices } from './manyOffices';
export { useRoundState } from './useRoundState';
export { useOtherPapers } from './useOtherPapers';
export { DeskOpenConfirm, openWords, useDeskOpen, type OpenWords } from './useDeskOpen';
export {
  ALL,
  SCOPE_SCREENS,
  ScopeCtx,
  keptRoute,
  shownScope,
  useScope,
  type ScopeRoute,
  type ScopeValue,
} from './scope';
export { Writable, useReadOnly } from './Writable';
export { FekLink, type FekLinkProps } from './FekLink';
export { useWordSample } from './useWordSample';
export { askPropose, onPropose, type ProposeAsk } from './proposeAsk';
export { askOrder, onOrder, ORDER_EVENT, type OrderAsk } from './orderAsk';
export { NO_POOLS, PoolCtx, usePool, type PoolValue } from './pool';
export { OwnStore, PoolStore, storeWithPools } from './PoolStore';
export { TodayAreaCtx, TodayViewCtx, TodayPickCtx, useTodayPicker, type TodayPicker, useTodayArea, useTodayViewDraw, type TodayViewDraw } from './todayArea';
export { HelpStepsCtx, useHelpSteps, type HelpSteps } from './helpSteps';
export { TotalProvider, useTotalData, type TotalData } from './totalData';
