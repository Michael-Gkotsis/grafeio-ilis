// «Μόνο κάποιες θέσεις…»: which seats of each ticked service are at this place.
//
// Purpose: `SeatsDialog` = a tick list of the seats of each ticked service of soldiers.
// Does NOT: change the drawing (the caller writes the choice with model/draw.ts `withSeats`).
// Owner layer: renderer/widgets/camp. Covering test: test/camp-screen.test.ts.
import { useState } from 'react';
import type { CampLink } from '../../../../core/camp/types';
import type { Settings } from '../../../../core/model/settings';
import { Button, Dialog } from '../../../shared/ui';
import { seatText, serviceSeats } from '../model/draw';

interface Props {
  links: readonly CampLink[];
  settings: Settings;
  onClose: () => void;
  onSave: (chosen: Map<string, string[]>) => void;
}

/** The seats of the ticked services with two seats or more. */
export function SeatsDialog({ links, settings, onClose, onSave }: Props) {
  const services = links.flatMap((link) => {
    if (link.t !== 'svc') return [];
    const posts = serviceSeats(settings, link.id);
    return posts.length > 1 ? [{ link, posts }] : [];
  });
  const [chosen, setChosen] = useState(
    () =>
      new Map(
        services.map(({ link, posts }) => {
          const keys = posts.map((p) => p.k);
          return [link.id, link.seats ? keys.filter((k) => link.seats!.includes(k)) : keys] as const;
        }),
      ),
  );
  const none = services.find(({ link }) => !chosen.get(link.id)?.length);
  const missing = none ? `Λείπει: μια θέση για «${none.link.name}»` : '';
  const tick = (id: string, key: string) =>
    setChosen((old) => {
      const keys = old.get(id) ?? [];
      return new Map(old).set(id, keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key]);
    });
  return (
    <Dialog
      title="Μόνο κάποιες θέσεις"
      onClose={onClose}
      footer={
        <>
          {missing && <span className="camp__missing">{missing}</span>}
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!!missing} why={missing || undefined} onClick={() => onSave(chosen)}>
            Εντάξει
          </Button>
        </>
      }
    >
      {services.map(({ link, posts }) => (
        <fieldset key={link.id} className="camp__seats">
          <legend>{link.name}</legend>
          {posts.map((post) => (
            <label key={post.k} className="camp__show">
              <input
                type="checkbox"
                checked={chosen.get(link.id)?.includes(post.k) ?? false}
                onChange={() => tick(link.id, post.k)}
              />
              <span>{seatText(post)}</span>
            </label>
          ))}
        </fieldset>
      ))}
    </Dialog>
  );
}
