// Screen «Ανταλλαγή»: the offices above and below, when their packages came, and the buttons to take and send.
// Purpose: `ExchangeScreen`; the table of offices (ui/OfficeTable.tsx), the lines after a take, the note about the next package
//   (L2.8), and the card «Κοινός φάκελος».
// Does NOT: hold state (model/useExchange.ts), write packages (features/org-send) or decide the words (model/view.ts).
// Owner layer: renderer/pages/exchange. Why: Phase 1 of the office levels: the company sends, the unit takes.
// Covering test: test/levels-screens.test.ts.
import { useState, type ReactNode } from 'react';
import type { CommonPart } from '../../../../core/org/common';
import { FormDialog } from '../../../features/noapp-office';
import { SendDialog, exchangeReadOnly, levelNoun } from '../../../features/org-send';
import { Button, NextStep, PageHeader } from '../../../shared/ui';
import { useClashes, useOfficeNoun, useOrg, useRoundState, useStore, Writable } from '../../../shared/model';
import {
  errorLine,
  goodOf,
  hasDesks,
  hasTree,
  isMainDesk,
  nextNote,
  roundTime,
  stoppedOf,
  type OrgFile,
  type RoundState,
} from '../../../../core/org';
import { exchangeLines } from '../model/view';
import { deskNeedsFull, deskRowsOf, folderReason, DESK_SENTENCE, MAIN_SENTENCE, NEED_FULL_TEXT } from '../model/deskView';
import { useDesks } from '../model/useDesks';
import { useExchange } from '../model/useExchange';
import { differsWords, useCommonDiff } from '../model/useCommonDiff';
import { CommonDiffDialog } from './CommonDiffDialog';
import { Clashes } from './Clashes';
import { CommonDialog } from './CommonDialog';
import { DeskTable } from './DeskTable';
import { FolderCard } from './FolderCard';
import { OfficeTable } from './OfficeTable';
import { OrdersDialog } from './OrdersDialog';
import { TakeLines } from './TakeLines';

/** The words of the card «Κοινός φάκελος»: the red line while the rounds fail, else the last good time. */
function folderWords(round: RoundState, folder: string | undefined, today: string): { good?: string; error?: string } {
  const stop = stoppedOf(round, folder);
  if (stop && folder) return { error: errorLine(stop, folder, today) };
  const good = goodOf(round, folder);
  return good ? { good: roundTime(good, today) } : {};
}

/** «Ανταλλαγή»: shown in the menu only when the office has a parent or children. */
export function ExchangeScreen() {
  const { reload } = useOrg();
  const { org, setOrg, rows, next, took, closeTook, busy, take, answer, pickFolder, clearFolder, setAuto } = useExchange();
  const { state, today } = useStore();
  const noun = useOfficeNoun();
  const [sending, setSending] = useState(false);
  const [common, setCommon] = useState(false);
  const [ordersOf, setOrdersOf] = useState<string | null>(null);
  const [formOf, setFormOf] = useState<string | null>(null);
  const desk = useDesks(org, setOrg);
  const diffs = useCommonDiff(org, state.settings, state.rules, state.ownFields);
  const [diffOf, setDiffOf] = useState<string | null>(null);
  const [only, setOnly] = useState<{ id: string; parts: CommonPart[] } | undefined>();
  const round = useRoundState(!!org?.folder, org);
  // L3.6: asked once after the first paint and again after a take; a company and a desk that is not the main one never ask
  const clashes = useClashes(!!org && isMainDesk(org) && org.children.length > 0, today, org);
  if (!org) return <PageHeader title="Ανταλλαγή" sub="Φορτώνει…" />;
  if (!isMainDesk(org) && !hasDesks(org))
    // a PC whose desk is not in the list: main refuses the send and the take
    return (
      <div className="ex">
        <PageHeader title="Ανταλλαγή" sub="Αυτός ο υπολογιστής είναι γραφείο του γραφείου σου." />
        <NextStep tone="info" title={exchangeReadOnly(org)} />
      </div>
    );
  const deskBlock = hasDesks(org) && (
    <>
      {desk.lines && <TakeLines lines={desk.lines} hint={null} onClose={desk.closeLines} />}
      <DeskTable
        rows={deskRowsOf(org, desk.desks, desk.full).map((r) => ({ ...r, note: round.bad?.[r.id] ?? r.note }))}
        reason={folderReason(org)}
        busy={desk.busy}
        onFolder={() => desk.sync('folder')}
        onUsb={() => desk.sync('usb')}
      />
    </>
  );
  // a desk that is not the main one, or a main desk with no office above or below: only the exchange between desks
  if (!isMainDesk(org) || !hasTree(org))
    return (
      <DeskOnly
        org={org}
        block={deskBlock}
        needFull={deskNeedsFull(org, desk.desks)}
        onOpenFull={desk.openFull}
        round={folderWords(round, org.folder, today)}
        onPick={pickFolder}
        onClear={clearFolder}
      />
    );
  const ordersChild = org.children.find((c) => c.id === ordersOf);
  const formChild = org.children.find((c) => c.id === formOf && c.noApp);
  const lines = exchangeLines(org, rows, next, state.ordersOut, { state, today }).map((l) => ({
    ...l,
    bad: round.bad?.[l.id],
  }));
  const parent = org.parent;
  const diff = diffs.find((d) => d.id === diffOf);
  const openCommon = () => {
    setOnly(undefined);
    setCommon(true);
  };
  const closeCommon = () => {
    setCommon(false);
    void reload(); // a send notes in org.json what went: read it again
  };
  const leave = async (id: string, marks: Record<string, string>) => {
    const r = await window.api.orgCommonLeave(id, marks);
    if (!r.ok) return;
    setOrg(r.org);
    setDiffOf(null);
  };
  return (
    <div className="ex">
      <PageHeader
        title="Ανταλλαγή"
        sub={
          parent
            ? 'Στέλνεις στο γραφείο «' +
              (parent.name || levelNoun(parent)) +
              '»' +
              (org.children.length ? ' και παίρνεις από όσα είναι κάτω από εσένα.' : '.')
            : 'Παίρνεις τα πακέτα από τα γραφεία που είναι κάτω από εσένα.'
        }
      >
        {org.children.length > 0 && (
          <Writable>
            <Button variant="outline" onClick={openCommon}>
              Στείλε κοινές ρυθμίσεις…
            </Button>
          </Writable>
        )}
        <Button variant="outline" disabled={busy} onClick={() => take('file')}>
          Φέρε από αρχείο…
        </Button>
        <Button disabled={busy} onClick={() => take('usb')}>
          Πάρε από USB
        </Button>
      </PageHeader>
      {took && <TakeLines lines={took.lines} hint={took.hint} onClose={closeTook} />}
      <OfficeTable
        noun={noun}
        lines={lines}
        wentFirst={!org.children.length}
        onSend={() => setSending(true)}
        onAnswer={answer}
        withOrders={org.children.length > 0}
        onOrders={setOrdersOf}
        onForm={setFormOf}
        differs={differsWords(diffs)}
        onDiff={setDiffOf}
      />
      {clashes.length > 0 && <Clashes clashes={clashes} today={today} />}
      {parent && next && <NextStep tone="info" title={nextNote(next, parent)} />}
      {deskBlock}
      <FolderCard
        folder={org.folder}
        hasChildren={!!org.children.length}
        {...folderWords(round, org.folder, today)}
        onPick={pickFolder}
        onClear={clearFolder}
        auto={parent && { on: !!org.autoSend, to: parent.name || levelNoun(parent), onChange: setAuto }}
      />
      {sending && <SendDialog org={org} onClose={() => setSending(false)} />}
      {common && <CommonDialog org={org} only={only} onClose={closeCommon} />}
      {diff && (
        <CommonDiffDialog
          name={org.children.find((c) => c.id === diff.id)?.name || 'Γραφείο χωρίς όνομα'}
          diff={diff}
          onLeave={(marks) => leave(diff.id, marks)}
          onSend={() => {
            setOnly({ id: diff.id, parts: diff.parts.map((p) => p.part) });
            setDiffOf(null);
            setCommon(true);
          }}
          onClose={() => setDiffOf(null)}
        />
      )}
      {formChild && <FormDialog id={formChild.id} name={formChild.name} list={!!formChild.list} onClose={() => setFormOf(null)} />}
      {ordersChild && <OrdersDialog child={ordersChild} org={org} onClose={() => setOrdersOf(null)} />}
    </div>
  );
}

/**
 * The screen of a desk that is not the main one (it exchanges only with the main desk) and of a main desk with no office above
 * or below (no packages to send or take). The shared folder is each PC's own to set.
 */
function DeskOnly(p: {
  org: OrgFile;
  block: ReactNode;
  needFull: boolean;
  onOpenFull: () => void;
  round: ReturnType<typeof folderWords>;
  onPick: () => void;
  onClear: () => void;
}) {
  const { org, block, needFull, onOpenFull, round, onPick, onClear } = p;
  const main = isMainDesk(org);
  return (
    <div className="ex">
      <PageHeader
        title="Ανταλλαγή"
        sub={main ? 'Αυτός ο υπολογιστής είναι το κύριο γραφείο.' : 'Αυτός ο υπολογιστής είναι γραφείο του γραφείου σου.'}
      />
      <NextStep tone="info" title={main ? MAIN_SENTENCE : DESK_SENTENCE} />
      {needFull && (
        <NextStep
          tone="bad"
          title={NEED_FULL_TEXT}
          actions={
            <Button onClick={onOpenFull}>Άνοιξε την πλήρη βάση…</Button>
          }
        />
      )}
      {block}
      <FolderCard folder={org.folder} hasChildren={false} {...round} onPick={onPick} onClear={onClear} />
    </div>
  );
}
