// The numbers of a chart, shared by model/chart.ts and model/chartParts.ts.
//
// Purpose: the shapes of one number, one bar, one row and one series.
// Does NOT: hold any logic.
// Owner layer: renderer/pages/tableview (types). Why: a file apart, so the two models make no import loop.
// Covering test: test/tableview-chart.test.ts.

/** A number of the chart and the table row it opens. */
export interface ChartNumber {
  value: number | null;
  text: string;
  /** The table lets the user press it. */
  press: boolean;
}

/** One bar. */
export interface ChartBar extends ChartNumber {
  key: string;
  /** Written beside the bar. */
  label: string;
  /** The name of the list behind the number. */
  who: string;
}

/** One row of the table with one number for each series of the chart. */
export interface ChartRow {
  key: string;
  /** Written under or beside the marks. */
  label: string;
  /** The name of the list behind the numbers. */
  who: string;
  /** A day after today. */
  future: boolean;
  today: boolean;
  /** A row the user made. */
  mine?: true;
  values: ChartNumber[];
  /** The total on top of a stack. */
  total?: ChartNumber;
}

/** A colour of the kit: the four of the series, then the quiet one. */
export type ChartSlot = 1 | 2 | 3 | 4 | 'other';

/** One series: a column of the table (or a part of «Δύναμη») with the colour it keeps. */
export interface ChartSeries {
  id: string;
  name: string;
  slot: ChartSlot;
}
