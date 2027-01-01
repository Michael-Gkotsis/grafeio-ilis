// The sheet of the file with the chart under the table.
//
// Purpose: `withPicture(sheet, chart)` adds `png`; when the picture cannot be made, the sheet stays and a warning says so.
// Does NOT: change a sheet when there is nothing to draw.
// Owner layer: renderer/pages/tableview (loaded only when the chart is on).
// Covering test: test/tableview-chart-screen.test.ts.
import type { AnalysisSheet } from '../../../../../shared/ipc/analysis';
import type { Chart } from '../../model/chart';
import { paperSvg } from './paperSvg';
import { svgPng } from '../../../../shared/lib/svgPng';

/** The warning when the picture cannot be made. */
export const NO_PICTURE = 'Το γράφημα δεν μπήκε στο αρχείο. Ο πίνακας μπήκε κανονικά.';

/** `sheet` with the picture of `chart`. */
export async function withPicture(
  sheet: AnalysisSheet,
  chart: Chart,
): Promise<{ sheet: AnalysisSheet; warnings: string[] }> {
  if (chart.kind === 'none') return { sheet, warnings: [] };
  const pic = paperSvg(chart);
  const png = pic && (await svgPng(pic.svg, pic.w, pic.h));
  return png ? { sheet: { ...sheet, png }, warnings: [] } : { sheet, warnings: [NO_PICTURE] };
}
