// The top bar (52 px): brand, search, ESSO chip, update/Excel chips, undo, guide, «⋯» menu and clock.
// Purpose: `TopBar` draws the header from props and the store; every click calls back into the shell.
// Does NOT: keep state, bind keys (useShortcuts.ts) or decide the texts of the clock and undo (useShellInfo.ts).
// Owner layer: renderer/app. Why: it was the first 25 lines of Shell's markup. It re-renders with Shell on purpose, so
//   the clock text and tooltips stay as fresh as before. Back, Legend and History moved into TopBarMore.tsx.
// Covering test: test/screens-main.test.ts (screen-shell-full / screen-shell-rail snapshots), test/shell-nav.test.ts.
import type { AppState, AuditEntry } from '../../shared/domain';
import type { ISODate } from '../../shared/dates';
import type { UpdInfo } from '../../shared/api';
import { appLogo } from '../../shared/brand';
import { dm, dmy, dow } from '../../shared/dates';
import { DEFAULT_SETTINGS } from '../../shared/domain';
import { upper } from '../../core/lib/text';
import { useScope, useShownUnit } from '../shared/model';
import { Caps } from '../shared/ui';
import { Button, Icon, Kbd, Logo } from '../ui';
import { UpdateChip } from '../update';
import { ExcelChip } from './ExcelChip';
import { ScopeSwitch } from './ScopeSwitch';
import { TopBarMore } from './TopBarMore';
import type { TotalChip } from './useTotalChip';
import { useNav, type Nav } from './nav';
import { screenName } from './routes';
import type { ScreenId } from './screenId';
import { useStore } from './store';

interface TopBarProps {
  /** View the «Πίσω» button goes to, or `undefined` when there is no history. */
  backTo: ScreenId | undefined;
  goBack: () => void;
  help: () => void;
  title: string;
  /** ESSO of the unit, empty when unknown. */
  essos: string;
  /** Unit mode: [people in strength, how many ΕΣΣΟ they come from]; null in a training centre. */
  unitN: [number, number] | null;
  /** In a total: soldiers and cadre of all its offices (null until they are read). Missing outside a total. */
  total?: TotalChip | null;
  /** In a total: the settings of the own office, whose name the bar says. */
  brand?: AppState['settings'];
  /** hh:mm, app time. */
  hm: string;
  clockTip: string;
  /** The action the undo button would undo, if any. */
  lastUndo: AuditEntry | undefined;
  /** The button and Ctrl+Z: undo now, or ask first when the action is old (undoAsk.ts). */
  onUndo: () => Promise<void>;
  upd: UpdInfo | null;
  onOpenUpdate: () => void;
  onOpenLegend: () => void;
  onOpenPalette: () => void;
}

/** The date and time button; a click opens Settings › Time and time zone. */
function clockButton(p: Pick<TopBarProps, 'hm' | 'clockTip'>, today: ISODate, go: Nav['go']) {
  return (
    <button
      type="button"
      className="today-lbl"
      aria-label={'Σήμερα ' + dow(today) + ' ' + dmy(today) + ' ώρα ' + p.hm}
      data-tip={p.clockTip}
      data-tip-side="bottom"
      onClick={() => go('templates', { tab: 'clock' })}
    >
      <span className="today-lbl__day">
        {dow(today)} {dm(today)}
      </span>
      <b className="today-time">{p.hm}</b>
    </button>
  );
}

/** «Αναίρεση» with a tooltip that names the action it would undo (and Ctrl+Z). */
function undoButton(lastUndo: AuditEntry | undefined, today: ISODate, undo: () => Promise<void>) {
  return (
    <Button
      variant="outline"
      size="sm"
      className="topbar__btn"
      disabled={!lastUndo}
      data-tip={
        lastUndo
          ? 'Αναίρεση: ' +
            lastUndo.text +
            ' (' +
            (lastUndo.day === today ? '' : dm(lastUndo.day) + ' ') +
            lastUndo.at +
            ') · Ctrl+Z'
          : 'Δεν υπάρχει κάτι για αναίρεση'
      }
      data-tip-side="left"
      onClick={() => undo()}
    >
      Αναίρεση
    </Button>
  );
}

/** The right side of the bar: update and Excel chips, undo, guide, «⋯» menu and clock. */
function TopBarTools(p: TopBarProps) {
  const { boot, today } = useStore();
  const { view, go } = useNav();
  const { lastUndo } = p;
  return (
    <div className="topbar__right">
      <ScopeSwitch />
      <UpdateChip u={p.upd} onOpen={p.onOpenUpdate} />
      <ExcelChip />
      {boot.version === 'dev' && (
        <span
          className="mockchip"
          data-tip="Δοκιμή στον browser: φανταστικά δεδομένα, τίποτα δεν αποθηκεύεται"
          data-tip-side="left"
        >
          Δοκιμαστικό
        </span>
      )}
      {undoButton(lastUndo, today, p.onUndo)}
      <Button
        variant="outline"
        size="sm"
        className="topbar__btn"
        aria-label="Βοήθεια"
        data-tip="Βοήθεια για αυτή την οθόνη (F1)"
        data-tip-side="left"
        onClick={p.help}
      >
        {Icon.help}
        <span className="topbar__lbl">Βοήθεια</span>
      </Button>
      <TopBarMore
        backTo={p.backTo ? screenName(p.backTo) : undefined}
        hasUpdate={!!p.upd && (!!p.upd.avail || p.upd.phase !== 'idle')}
        routeKey={view}
        onBack={p.goBack}
        onOpenHistory={() => go('history')}
        onOpenLegend={p.onOpenLegend}
        onOpenUpdate={p.onOpenUpdate}
        onOpenDiag={() => go('diag')}
      />
      {clockButton(p, today, go)}
    </div>
  );
}

/** The chip next to the search: the strength of a total, of the unit, or the ΕΣΣΟ. */
function HeadChip({ total, unitN, essos }: Pick<TopBarProps, 'total' | 'unitN' | 'essos'>) {
  const { state } = useStore();
  const { office } = useScope();
  const shown = useShownUnit(); // one office below: its own word, not the mode of its settings
  if (total !== undefined) {
    return (
      total && (
        <span className="essochip" data-tip={total.tip} data-tip-side="bottom">
          <small>{total.word}</small>
          <b>{total.n}</b>
        </span>
      )
    );
  }
  if (unitN) {
    return (
      <span className="essochip" data-tip={'Σε δύναμη τώρα, από ' + unitN[1] + ' ΕΣΣΟ'} data-tip-side="bottom">
        <small>{office ? upper(shown.nom) : 'ΜΟΝΑΔΑ'}</small>
        <b>{unitN[0]}</b>
      </span>
    );
  }
  return (
    essos && (
      <span
        className="essochip"
        data-tip={
          state.settings.essos ? 'Η τωρινή ΕΣΣΟ (Ρυθμίσεις › ΕΣΣΟ)' : 'ΕΣΣΟ όσων είναι σε δύναμη (από το Δυναμολόγιο)'
        }
        data-tip-side="bottom"
      >
        <small>ΕΣΣΟ</small>
        <b>{essos}</b>
      </span>
    )
  );
}

/** The header of the shell. */
export function TopBar(p: TopBarProps) {
  const { state, boot } = useStore();
  const settings = p.brand ?? state.settings;
  return (
    <header className="topbar">
      <div className="brand" data-tip={p.title + ' · Έκδοση ' + boot.version} data-tip-side="bottom">
        <Logo size={24} {...appLogo(settings)} />
        <span className="brand__text">
          <Caps text={p.title} />
          <small>
            {/* a clean install shows no unit name until people exist; the form default itself is unchanged */}
            {settings.unit[2] === DEFAULT_SETTINGS.unit[2] && !state.people.length && !state.cadreList.length
              ? ''
              : settings.unit[2] || ''}
          </small>
        </span>
      </div>
      <button
        type="button"
        className="searchbtn"
        aria-label="Αναζήτηση"
        data-tip="Βρες άνθρωπο, οθόνη ή ενέργεια από οπουδήποτε (Ctrl+K)"
        onClick={p.onOpenPalette}
      >
        {Icon.search}
        <span>Βρες άνθρωπο, οθόνη ή ενέργεια…</span>
        <Kbd>Ctrl K</Kbd>
      </button>
      <HeadChip total={p.total} unitN={p.unitN} essos={p.essos} />
      <TopBarTools {...p} />
    </header>
  );
}
