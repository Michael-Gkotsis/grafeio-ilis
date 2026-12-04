// Screen «ΗΚΑΙ»: the day's ΗΚΑΙ form, a summary of where each number comes from, and the cards that fill the rest.
// Purpose: `HkaiScreen`, route `hkai`; wide screens show the KPI strip across the page, then summary and sheets side by
//   side (the sheets stay in view while the summary scrolls), a phone has three tabs.
// Does NOT: hold state (model/useHkai.ts), build the sheets (shared/lib/sheets/hkai.ts) or write the Excel (main).
// Owner layer: renderer/pages/hkai. Why: moved from screens/other.ts (Phase 6); htm became TSX with the same markup,
//   text nodes, keys and hook order. The screen only shows the ΗΚΑΙ: Ποινές, Άδειες and Αιτήσεις went to
//   «Καταστάσεις» and the Ημερήσια Διαταγή has its own menu (U5); old links with `hkTab` pass through
//   app/normalizeRoute.ts. U13 gave it its own `hkai__*` look (the legacy `.strength` grid is no longer used here).
// Covering test: test/screens-main.test.ts, test/hkai-view.test.ts.
import { ExportButton } from '../../../widgets/export';
import { requestLeave } from '../../../shared/lib/pending';
import { Button, DateBar, PageHeader, Tabs } from '../../../shared/ui';
import { addDays, dmy } from '../../../../shared/dates';
import { HK } from '../../../../shared/unit';
import { useHkai } from '../model/useHkai';
import { hkaiSheets } from './HkaiSheets';
import { hkaiStrip } from './HkaiStrip';
import { hkaiSummary } from './HkaiSummary';

/** The «ΗΚΑΙ» page. */
export function HkaiScreen() {
  return <HkaiMain />;
}

function HkaiMain() {
  const s = useHkai();
  const { nav, today, date, mobile, side, setSide, hp } = s;
  const strip = hkaiStrip(s);
  const sum = hkaiSummary(s);
  const sheets = hkaiSheets(s);
  return (
    <div className="hkai">
      <PageHeader title={HK() + ' της ' + dmy(date)} sub="Βγαίνει μόνη της· κάθε αριθμός ανοίγει τα ονόματα.">
        <DateBar
          value={date}
          onChange={(d: string) => requestLeave(() => nav.set({ hkaiDate: d }))}
          days={[addDays(today, -1), today, addDays(today, 1)]}
        />
        <div className="page-head__acts">
          <ExportButton kind="hkai" date={date} label={'η ' + HK()} pick={hp} />
          <Button
            size="sm"
            variant="outline"
            onClick={() => requestLeave(() => nav.go('templates', { tab: 'hkrows' }))}
            data-tip="Ρυθμίσεις › Γραμμές και ονόματα ΗΚΑΙ"
          >
            Ρυθμίσεις {HK()}…
          </Button>
        </div>
      </PageHeader>
      {mobile ? (
        <>
          <div className="hkai__tabs">
            <Tabs
              value={side}
              onChange={setSide}
              items={[
                { value: 'sum', label: 'Σύνοψη' },
                { value: 'front', label: 'Μπροστινή σελίδα' },
                { value: 'back', label: 'Πίσω σελίδα' },
              ]}
            />
          </div>
          {side === 'sum' ? (
            <>
              {strip}
              {sum}
            </>
          ) : (
            sheets
          )}
        </>
      ) : (
        <>
          {strip}
          <div className="hkai__grid">
            {sum}
            {sheets}
          </div>
        </>
      )}
    </div>
  );
}
