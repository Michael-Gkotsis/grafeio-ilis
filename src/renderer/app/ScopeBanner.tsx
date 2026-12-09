// The line under the top bar about the office shown (Office levels PR 1.4).
//
// Purpose: `ScopeBanner` says «Βλέπεις τον … με στοιχεία της …» with «Γύρνα στο γραφείο σου» while a child office is shown,
//   «Φόρτωση…» while its copy loads, and the reason when a copy could not be shown (no package yet).
// Does NOT: load or switch anything (ScopeProvider.tsx; the button only calls `setScope(null)`).
// Owner layer: renderer/app. Why: a screen of a child office is read only; the person must always see whose numbers these are.
// Covering test: test/levels-scope.test.ts (words), test/levels-scope-render.test.tsx.
import { Button } from '../ui';
import { NextStep } from '../shared/ui';
import { useOrg, useScope } from '../shared/model';
import { allBannerText, bannerText } from './scopeModel';

export function ScopeBanner() {
  const { office, all, loading, notice, closeNotice, setScope } = useScope();
  const { org } = useOrg();
  if (loading) return <div className="empty">Φόρτωση…</div>;
  if (notice) {
    return (
      <NextStep
        tone={notice.tone}
        title={notice.title}
        actions={
          <Button variant="outline" onClick={closeNotice}>
            Εντάξει
          </Button>
        }
      />
    );
  }
  if (all && org) {
    return (
      <NextStep
        tone="info"
        title={allBannerText(all.length, org.self.level)}
        actions={<Button onClick={() => setScope(null)}>Γύρνα στο γραφείο σου</Button>}
      />
    );
  }
  if (!office) return null;
  return (
    <NextStep
      tone="info"
      title={bannerText(office)}
      actions={<Button onClick={() => setScope(null)}>Γύρνα στο γραφείο σου</Button>}
    />
  );
}
