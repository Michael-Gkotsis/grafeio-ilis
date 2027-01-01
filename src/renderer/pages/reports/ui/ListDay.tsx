// Έντυπα › «Τα χαρτιά της μέρας»: the papers the office makes every day (ΦΡΟΥΡΑ, ΗΚΑΙ, Ημερήσια Διαταγή, Εξοδούχοι and
// the own forms the user put there), each with its state in words and the button of its screen.
// Purpose: `DayTab`.
// Does NOT: decide the state of a paper (model/dayPapers.ts) or make a file (the screens of the papers, the «Τα χαρτιά
//   της μέρας» dialog of features/day-forms, and `go` for an own form).
// Owner layer: renderer/pages/reports. Why: the old row of five buttons becomes a tab (Έντυπα redesign, plan section 5,
//   picture 19).
// Covering test: test/screens-main.test.ts, test/reports-list-view.test.ts.
import { dayTip } from '../model/repShown';
import { useMemo } from 'react';
import { useSourceStatus } from '../../../widgets/sources-alert';
import { useOtherPapers } from '../../../shared/model';
import { Badge, Button, Icon, NextStep } from '../../../shared/ui';
import { dayBanner, dayPapers, type DayPaper } from '../model/dayPapers';
import type { ReportsList } from '../model/useReportsList';
import { StaleBox } from './StaleBox';

function paperRow({ nav, go }: ReportsList, x: DayPaper) {
  const { rep } = x;
  return (
    <li key={x.key} className="replist-row">
      <span className="replist-row__ic" aria-hidden="true">
        A4
      </span>
      <div className="replist-row__txt">
        <b className="replist-row__name">{x.title}</b>
        <span className="replist-row__say">{x.say}</span>
      </div>
      <Badge tone={x.tone}>{x.badge}</Badge>
      {x.paper && (
        <Badge tone={x.paper.tone === 'warn' ? 'warn' : x.paper.tone === 'ok' ? 'ok' : 'outline'}>{x.paper.text}</Badge>
      )}
      {x.paper?.again && x.file && (
        <Button size="sm" variant="outline" onClick={() => void window.api.printFile(x.file as string)}>
          Τύπωσε ξανά
        </Button>
      )}
      {rep ? (
        <Button size="sm" variant="outline" disabled={x.tone === 'bad'} why={x.badge} onClick={() => go(rep)}>
          {x.btn}
        </Button>
      ) : (
        <Button size="sm" variant="outline" onClick={() => x.go && nav.go(x.go[0], x.go[1])}>
          {x.btn}
        </Button>
      )}
    </li>
  );
}

/** The tab «Τα χαρτιά της μέρας»: the banner with «Βγάλε όσα είναι έτοιμα…» and one row for each paper. */
export function DayTab({ m }: { m: ReportsList }) {
  const { state, today, tomorrow, setDayForms } = m;
  const { forms } = useSourceStatus();
  const others = useOtherPapers();
  const rows = useMemo(() => dayPapers(state, today, tomorrow, forms, others), [state, today, tomorrow, forms, others]);
  const banner = dayBanner(rows);
  return (
    <div className="replist">
      {rows.length > 0 && (
        <NextStep
          tone={banner.tone}
          title={banner.title}
          actions={
            <Button onClick={() => setDayForms(true)} data-tip={dayTip(m.state.settings)}>
              {Icon.print}
              {banner.btn}
            </Button>
          }
        >
          {banner.sub}
        </NextStep>
      )}
      <StaleBox />
      <ul className="replist-box" aria-label="Τα χαρτιά της μέρας">
        {rows.map((x) => paperRow(m, x))}
      </ul>
      <p className="replist-foot">
        Για να μπει εδώ ένα δικό σου έντυπο: στα «Τα έντυπά μου» πάτα «Άλλαξε» και, στο «Πού βγαίνει», διάλεξε «Βγαίνει
        και από Τα χαρτιά της μέρας».
      </p>
    </div>
  );
}
