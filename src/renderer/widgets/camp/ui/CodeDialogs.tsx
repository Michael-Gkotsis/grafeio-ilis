// The windows that ask for the code of the drawing: the first drawing, a new code, a forgotten one and the locked tab.
//
// Purpose: `FirstDialog`, `ChangeCodeDialog`, `ForgetDialog` and `LockForm`.
// Does NOT: keep a code after the window closes, write it to a log, a toast, the route or localStorage.
// Owner layer: renderer/widgets/camp. Why: the code lives only in the state of these parts and dies with them.
// @decision Michael 1/1/2027: the sketch of the camp opens only with a code.
// Covering test: test/camp-screen.test.ts.
import { useState, type FormEvent } from 'react';
import { CODE_MAX, CODE_MIN, codeProblem, type CodeValues } from '../model/code';
import { Button, Dialog } from '../../../shared/ui';

const LOSE_TEXT =
  'Το σχέδιο ανοίγει μόνο με τον κωδικό, και στο αντίγραφο USB. Αν ξεχάσεις τον κωδικό, το σχεδιάζεις από την αρχή.';

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  shown: boolean;
  current?: boolean;
}

/** One code box with its label. */
export function CodeField({ label, value, onChange, shown, current }: FieldProps) {
  return (
    <label className="camp__code">
      <span className="field__label">{label}</span>
      <input
        className="ui-input"
        type={shown ? 'text' : 'password'}
        maxLength={CODE_MAX}
        autoComplete={current ? 'off' : 'new-password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function ShowBox({ shown, onChange }: { shown: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="camp__show">
      <input type="checkbox" checked={shown} onChange={(e) => onChange(e.target.checked)} />
      <span>Δείξε τον κωδικό</span>
    </label>
  );
}

// The buttons of a code window: «Άκυρο», what is missing, and the one that sends.
interface FootProps {
  missing: string;
  busy: boolean;
  send: string;
  onClose: () => void;
  onSend: () => void;
}

function Foot({ missing, busy, send, onClose, onSend }: FootProps) {
  return (
    <>
      {missing && <span className="camp__missing">{missing}</span>}
      <Button variant="ghost" onClick={onClose}>
        Άκυρο
      </Button>
      <Button disabled={busy || !!missing} why={missing || undefined} onClick={onSend}>
        {send}
      </Button>
    </>
  );
}

// One call to main from a window: busy while it runs, the reason when it fails.
function useSend(run: () => Promise<{ ok: true } | { ok: false; error: string }>, done: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async () => {
    setBusy(true);
    const r = await run();
    setBusy(false);
    if (r.ok) done();
    else setError(r.error);
  };
  return { busy, error, send };
}

const onEnter = (go: () => void, missing: string) => (e: FormEvent) => {
  e.preventDefault();
  if (!missing) go();
};

/** Before the first drawing: what it is, and the code twice. */
export function FirstDialog({ onClose, onMade }: { onClose: () => void; onMade: () => void }) {
  const [v, setV] = useState<CodeValues>({ next: '', again: '' });
  const [shown, setShown] = useState(false);
  const { busy, error, send } = useSend(() => window.api.campCreate(v.next), onMade);
  const missing = codeProblem(v);
  return (
    <Dialog
      title="Πριν σχεδιάσεις το στρατόπεδο"
      onClose={onClose}
      footer={<Foot missing={missing} busy={busy} send="Ξεκίνα το σχέδιο" onClose={onClose} onSend={send} />}
    >
      <p className="camp__text">
        Το σχέδιο θα δείχνει πού είναι οι σκοπιές και ποιος φυλάει κάθε ώρα. Ρώτα πρώτα τον διοικητή αν επιτρέπεται.
      </p>
      <p className="camp__text">{LOSE_TEXT}</p>
      <form className="camp__codes" onSubmit={onEnter(send, missing)}>
        <CodeField label="Κωδικός" value={v.next} shown={shown} onChange={(next) => setV({ ...v, next })} />
        <CodeField label="Ξανά ο κωδικός" value={v.again} shown={shown} onChange={(again) => setV({ ...v, again })} />
        <button type="submit" hidden />
      </form>
      <ShowBox shown={shown} onChange={setShown} />
      {error && (
        <p className="camp__error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}

/** «Άλλαξε κωδικό…»: the old code and the new one twice. */
export function ChangeCodeDialog({ onClose }: { onClose: () => void }) {
  const [v, setV] = useState<CodeValues>({ old: '', next: '', again: '' });
  const [shown, setShown] = useState(false);
  const { busy, error, send } = useSend(() => window.api.campChangeCode(v.old ?? '', v.next), onClose);
  const missing = codeProblem(v);
  return (
    <Dialog
      title="Άλλαξε κωδικό"
      onClose={onClose}
      footer={<Foot missing={missing} busy={busy} send="Άλλαξε τον κωδικό" onClose={onClose} onSend={send} />}
    >
      <form className="camp__codes camp__codes--col" onSubmit={onEnter(send, missing)}>
        <CodeField
          label="Ο παλιός κωδικός"
          value={v.old ?? ''}
          shown={shown}
          current
          onChange={(old) => setV({ ...v, old })}
        />
        <CodeField label="Νέος κωδικός" value={v.next} shown={shown} onChange={(next) => setV({ ...v, next })} />
        <CodeField
          label="Ξανά ο νέος κωδικός"
          value={v.again}
          shown={shown}
          onChange={(again) => setV({ ...v, again })}
        />
        <button type="submit" hidden />
      </form>
      <ShowBox shown={shown} onChange={setShown} />
      {error && (
        <p className="camp__error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}

/** «Ξέχασα τον κωδικό…»: what is lost, and the way to start again. */
export function ForgetDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { busy, error, send } = useSend(() => window.api.campForget(), onDone);
  return (
    <Dialog
      role="alertdialog"
      title="Ξέχασα τον κωδικό"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button variant="destructive" disabled={busy} onClick={send}>
            Ξεκίνα από την αρχή
          </Button>
        </>
      }
    >
      <p className="camp__text">
        Χωρίς τον κωδικό το σχέδιο δεν ανοίγει. Η εφαρμογή κρατά το παλιό αρχείο και εσύ σχεδιάζεις από την αρχή.
      </p>
      {error && (
        <p className="camp__error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  );
}

/** The locked tab: the code, the way out for a forgotten one and a drawing from a file. */
export function LockForm({ onOpen, onFile }: { onOpen: () => void; onFile: () => void }) {
  const [code, setCode] = useState('');
  const [forget, setForget] = useState(false);
  const { busy, error, send } = useSend(() => window.api.campOpen(code), onOpen);
  const missing = code.length < CODE_MIN;
  return (
    <div className="camp__lock">
      <p className="camp__text">Το σχέδιο του στρατοπέδου είναι κλειδωμένο.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!missing && !busy) void send();
        }}
      >
        <CodeField label="Κωδικός" value={code} shown={false} current onChange={setCode} />
        <Button type="submit" disabled={busy || missing} why={`Λείπει: ο κωδικός (${CODE_MIN} χαρακτήρες και πάνω)`}>
          Άνοιξε
        </Button>
      </form>
      {error && (
        <p className="camp__error" role="alert">
          {error}
        </p>
      )}
      <div className="camp__links">
        <button type="button" className="camp__forgot" onClick={() => setForget(true)}>
          Ξέχασα τον κωδικό…
        </button>
        <button type="button" className="camp__forgot" onClick={onFile}>
          Άνοιξε από αρχείο…
        </button>
      </div>
      {forget && (
        <ForgetDialog
          onClose={() => setForget(false)}
          onDone={() => {
            setForget(false);
            onOpen();
          }}
        />
      )}
    </div>
  );
}
