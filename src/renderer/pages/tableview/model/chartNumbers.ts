// The numbers of a chart, shared by model/chart.ts and model/chartParts.ts.
//
// Purpose: the shapes of one number and one bar.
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
