// Screen «ΗΚΑΙ»: the day's ΗΚΑΙ form, a summary of where each number comes from, and the cards that fill the rest.
// Purpose: `HkaiScreen`, route `hkai`; wide screens show the KPI strip across the page, then summary and sheets side by
//   side (the sheets stay in view while the summary scrolls), a phone has three tabs.
// Does NOT: hold state (model/useHkai.ts), build the sheets (shared/lib/sheets/hkai.ts) or write the Excel (main).
// Owner layer: renderer/pages/hkai. Why: moved from screens/other.ts (Phase 6); htm became TSX with the same markup,
//   text nodes, keys and hook order. The screen only shows the ΗΚΑΙ: Ποινές, Άδειες and Αιτήσεις went to
//   «Καταστάσεις» and the Ημερήσια Διαταγή has its own menu (U5); old links with `hkTab` pass through
//   app/normalizeRoute.ts. U13 gave it its own `hkai__*` look (the legacy `.strength` grid is no longer used here).
// Covering test: test/screens-main.test.ts, test/hkai-view.test.ts.
import { useNav, useReadOnly, useScope, Writable } from '../../../shared/model';
import { useState } from 'react';
import { HkVehSwitch } from '../../../features/hk-veh-switch';
import { ExportDock } from '../../../widgets/export';
import { PaperNote } from '../../../widgets/sources-alert';
import { requestLeave } from '../../../shared/lib/pending';
import { Button, DateBar, Dialog, MoreMenu, PageHeader, Tabs } from '../../../shared/ui';
import { addDays, dm, dmy, dow } from '../../../../shared/dates';
import { HK } from '../../../../shared/unit';
import { useHkai } from '../model/useHkai';
import { HkaiOfficeRow } from '../../../widgets/office-row';
import { HkaiCheck } from './HkaiCheck';
import { HkWizardHost } from './HkWizardHost';
import { HkOwnNote } from './HkOwnNote';
import { NewHkHost } from './NewHkHost';
import { OwnOnlyNote } from './OwnOnlyNote';
import { hkaiSheets } from './HkaiSheets';
import { hkaiStrip } from './HkaiStrip';
import { HkaiTotal } from './HkaiTotal';
import { useTotalName } from '../model/useTotalName';
import { hkaiSummary } from './HkaiSummary';
import { HkSetupPage } from './setup/HkSetupPage';

/** The «ΗΚΑΙ» page. */
export function HkaiScreen() {
  // PC.6a: the route parameter `hkset` shows the page «Στήσιμο» in place of the day (nothing in a read-only office)
  const hkset = useNav().params.hkset;
  const ro = useReadOnly();
  return (
    <>
      {hkset && !ro ? <HkSetupPage /> : <HkaiMain />}
      <NewHkHost />
    </>
  );
}

function HkaiMain() {
  const s = useHkai();
  const { nav, today, date, mobile, side, setSide, hp, h, state } = s;
  const [pv, setPv] = useState(false);
  const strip = hkaiStrip(s);
  const sum = hkaiSummary(s);
  // a read-only office has no paper: on a phone the summary only, without the page tabs (Office levels 1.7)
  const ro = useReadOnly();
  const tabs = mobile && !ro;
  const total = !!useScope().all;
  const totalName = useTotalName();
  return (
    <div className="hkai">
      <PageHeader
        title={HK() + ' της ' + dmy(date)}
        sub={totalName ?? 'Η ημερήσια αναφορά. Βγαίνει μόνη της από τη Δύναμη. Εσύ την ελέγχεις και την τυπώνεις.'}
      >
        <div className="page-head__acts">
          <Writable>
            <MoreMenu
              resetKey={date}
              sections={[
                {
                  key: 'setup',
                  rows: [
                    {
                      key: 'rows',
                      label: 'Στήσιμο ' + HK() + '…',
                      tip: 'Η σελίδα με ό,τι μένει ίδιο κάθε μέρα: καταστάσεις, στήλες, γραμμές, κεφαλίδα, πίσω σελίδα',
                      onClick: () => nav.set({ hkset: 'st' }),
                    },
                    {
                      key: 'wizard',
                      label: 'Οδηγός ' + HK() + '…',
                      tip: 'Τα πέντε βήματα: χαρτί, γραμμές και στήλες, κεφαλίδα και υπογραφές, πίσω σελίδα, δοκιμή',
                      onClick: () => nav.set({ hkwiz: '1' }),
                    },
                    {
                      key: 'newhk',
                      label: 'Νέα ' + HK() + ' από το μηδέν…',
                      tip: 'Ένα νέο χαρτί ' + HK() + ' με τις στήλες και τις γραμμές που διαλέγεις',
                      onClick: () => nav.set({ hknew: '1' }),
                    },
                  ],
                },
              ]}
            />
          </Writable>
        </div>
      </PageHeader>
      <HkaiOfficeRow date={date} />
      <DateBar
        value={date}
        onChange={(d: string) => requestLeave(() => nav.set({ hkaiDate: d }))}
        days={[addDays(today, -1), today, addDays(today, 1)]}
      />
      <Writable>
        <OwnOnlyNote settings={state.settings} />
        <HkOwnNote short />
        <PaperNote kind="hkai" date={date} />
        <HkVehSwitch />
      </Writable>
      {total ? (
        <HkaiTotal s={s} />
      ) : tabs ? (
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
            hkaiSheets(s)
          )}
        </>
      ) : (
        <>
          <HkaiCheck
            h={h}
            actions={
              <Writable>
                <Button onClick={() => setPv(true)}>Δες το χαρτί</Button>
              </Writable>
            }
          />
          {strip}
          {sum}
          {pv && (
            <Dialog
              size="xl"
              title={'Το χαρτί · ' + HK() + ' ' + dm(date)}
              description="Είναι το ίδιο αρχείο που βγαίνει στο Excel."
              onClose={() => setPv(false)}
              footer={
                <Button variant="outline" onClick={() => setPv(false)}>
                  Κλείσε
                </Button>
              }
            >
              {hkaiSheets(s)}
            </Dialog>
          )}
        </>
      )}
      {!total && (
        <>
          <ExportDock
            kind="hkai"
            date={date}
            label={'η ' + HK()}
            title={
              <>
                {HK()} {dow(date)} {dm(date)}
              </>
            }
            printName={HK() + ' ' + dow(date) + ' ' + dm(date)}
            status="Μπροστινή και πίσω σελίδα"
            onView={() => (mobile ? setSide('front') : setPv(true))}
            pick={hp}
          />
          <HkWizardHost />
        </>
      )}
    </div>
  );
}
