// Το αντίγραφο που κρατά η εφαρμογή για κάθε έντυπο άλλης μονάδας με έτοιμο χάρτη (βήμα 4α του «Χάρτη προτύπου», Michael 4/12): το αρχείο όπως ήταν όταν
// πατήθηκε «Αποθήκευση και χρήση», στον φάκελο «Πρότυπα εντύπων» με όνομα map-<sha1 του αρχείου>.xlsx. Όταν η μονάδα αλλάξει το αρχείο της, η εξαγωγή γεμίζει
// αυτό το αντίγραφο (με τον χάρτη του) ώσπου ο χρήστης να δει τι άλλαξε, και η οθόνη «Χάρτης…» συγκρίνει το αντίγραφο με το νέο αρχείο (shared/cellMapMove.ts).
// Ένα αντίγραφο δεν σβήνεται ποτέ από εδώ: μια «Αναίρεση» φέρνει πίσω τον παλιό χάρτη και τότε το θέλει ξανά. Το αρχείο της μονάδας δεν γράφεται ποτέ.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const sha1 = (b: Buffer) => crypto.createHash('sha1').update(b).digest('hex');
export const keptName = (hash: string) => 'map-' + hash + '.xlsx';
// γράφει το αντίγραφο αν λείπει (πρώτα σε προσωρινό αρχείο: μισό αντίγραφο δεν μένει ποτέ με το σωστό όνομα)
export async function keepCopy(dir: string, hash: string, data: Buffer): Promise<void> {
  const f = path.join(dir, keptName(hash)); if (fs.existsSync(f)) return;
  await fs.promises.mkdir(dir, { recursive: true });
  const tmp = f + '.tmp'; await fs.promises.writeFile(tmp, data); await fs.promises.rename(tmp, f);
}
// το αντίγραφο, μόνο αν είναι ακριβώς το αρχείο για το οποίο φτιάχτηκε ο χάρτης (ίδιο sha1)
export async function keptCopy(dir: string, hash: string): Promise<Buffer | null> {
  try { const b = await fs.promises.readFile(path.join(dir, keptName(hash))); return sha1(b) === hash ? b : null; } catch { return null; }
}
