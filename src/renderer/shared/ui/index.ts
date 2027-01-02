// Public API of shared/ui: the generic UI primitives. Import from here (or through the legacy shims
// renderer/ui.ts and renderer/select.ts while the screens still use them).
export { ActiveFilter, type ActiveFilterProps } from './ActiveFilter';
export { Alert, type AlertProps } from './Alert';
export { Badge, Kbd, type BadgeProps } from './Badge';
export { Button, Why, type ButtonProps } from './Button';
export { Caps } from './Caps';
export { CapsBadge } from './CapsBadge';
export { Card, type CardProps } from './Card';
export { MoreMenu, useOpenMark, type MoreMenuProps, type MoreRow, type MoreSection } from './MoreMenu';
export { NextStep, type NextStepProps } from './NextStep';
export { PaperDock, type PaperDockProps } from './PaperDock';
export { ChoiceField, type ChoiceFieldProps } from './ChoiceField';
export { Combo, type ComboOpt, type ComboProps } from './Combo';
export { DateBar, emptyNote, type DateBarProps, type DayNote } from './DateBar';
export { OpenDayNote, openDayText } from './OpenDayNote';
export { DateField, type DateFieldProps } from './DateField';
export { DateRangeField, type DateRangeFieldProps } from './DateRangeField';
export { Dialog, DialogLeave, DiscardAsk, type DialogProps, type DiscardAskProps } from './Dialog';
export { ErrorBoundary, errorText, type ErrorBoundaryProps } from './ErrorBoundary';
export { Icon, type IconName } from './Icon';
export { LegendDialog, type LegendDialogProps } from './LegendDialog';
export { Logo, type LogoProps } from './Logo';
export { MonthField, type MonthFieldProps } from './MonthField';
export { MonthGrid, todayNOf, type GridCell, type GridDay, type GridRow, type GridSel, type MonthGridProps } from './MonthGrid';
export { FindBar, type FindBarProps, type FindChip, type FindOption, type FindSelect } from './FindBar';
export { PageHeader, type PageHeaderProps } from './PageHeader';
export { RangeField } from './RangeField';
export { Select, type SelectProps } from './Select';
export { BackLine, SettingList, SettingRow, type BackStep, type SettingRowProps } from './SettingRow';
export { Sheet, type SheetProps } from './Sheet';
export { SheetNav, useSheetNav, type SheetNavState } from './SheetNav';
export { TimeField, useTimeOptions, type TimeFieldProps, type TimeQuick } from './TimeField';
export { UnsavedDialog, type UnsavedDialogProps } from './UnsavedDialog';
export { Strip, type StripProps } from './Strip';
export { Switch, type SwitchBoxProps } from './Switch';
export { ValueText, type ValueTextProps } from './ValueText';
export { pagesIn, PvPager, usePvPages } from './pvPages';
export { Segmented, Tabs, type SegmentedProps, type SwitchProps, type TabItem } from './Tabs';
export {
  TOAST_MAX,
  ToastItem,
  ToastFilter,
  ToastProvider,
  toastAdd,
  toastMs,
  useToast,
  useToastPrune,
  warnN,
  type Toast,
  type ToastAction,
  type ToastIn,
  type ToastTone,
} from './Toast';
export { VirtualList, type VirtualListProps } from './VirtualList';
export { installTips } from './tips';
export { matches, valueEvent, type ValueEvent } from './dropdown';
export { useDirty } from './useDirty';
export { useEscape } from './useEscape';
export { useFloat, type FloatPos } from './useFloat';
export { useMedia, useViewportHeight } from './useMedia';
export { useMonthHalves, type DayRange, type MonthCols, type MonthHalves } from './useMonthHalves';
export { GoLink, type GoLinkProps } from './GoLink';
export { KpiStrip, type KpiCell, type KpiStripProps } from './KpiStrip';
export { RestRows, useParts } from './useParts';
