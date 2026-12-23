// Public API of the chart kit (own SVG charts, no library).
// Purpose: one import path for the lazy pages that draw charts (`shared/ui/charts`).
// Does NOT: get re-exported from shared/ui/index.ts: the main bundle must not carry the kit.
// Owner layer: renderer/shared/ui/charts. Covering test: test/charts-model.test.ts, test/charts-render.test.tsx.
export { BarList, type BarListProps, type BarRow } from './BarList';
export { BarGroups, type BarGroup, type BarGroupsProps } from './BarGroups';
export { BarTable, type BarTableProps, type BarTableRow, type RowStatus } from './BarTable';
export { ChartFrame, DataTable, Legend, type ChartFrameProps } from './ChartFrame';
export { ChartTip } from './ChartTip';
export { ColumnChart, type ColumnChartProps } from './ColumnChart';
export { DotPlot, type DotPlotProps, type DotRow } from './DotPlot';
export { LineChart, type LineChartProps, type RefLine } from './LineChart';
export { PieChart, type PieChartProps } from './PieChart';
export { MonthMap, WEEKDAYS, firstWeekday, stepOf, type MonthMapProps } from './MonthMap';
export { SmallMultiples, type SmallMultiplesProps } from './SmallMultiples';
export { StatTile, type StatTileProps, type TileStatus } from './StatTile';
export { spreadLabels } from './model/labels';
export { dotsDomain, type DotsAxis } from './model/dots';
export { PIE_MAX, PIE_MIN, pieSlices, type PiePart, type Slice } from './model/pie';
export {
  bandLayout,
  fmtDM,
  fmtNum,
  fmtPercent,
  fmtSigned,
  lineDomain,
  linearMap,
  niceTicks,
  round1,
  type Band,
  type Ticks,
} from './model/scale';
export {
  MAX_SERIES,
  OTHER_KEY,
  OTHER_NAME,
  colourSeries,
  slotClass,
  type Coloured,
  type FoldMode,
  type Series,
  type Slot,
} from './model/series';
export { seriesTable, type TableData } from './model/tables';
export { useMarks, type MarkProps, type Marks, type PickInfo, type TipContent, type TipState } from './useChartTip';
