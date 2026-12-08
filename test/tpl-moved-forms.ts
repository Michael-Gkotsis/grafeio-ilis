// biome-ignore-all format: dense test code, kept line for line as in main
// Έντυπο υπηρεσιών μιας άλλης μονάδας για τα τεστ του «Το αρχείο άλλαξε» (χάρτης προτύπου, βήμα 4α): ενωμένες λέξεις υπηρεσιών, μια υπηρεσία με σταθερά ονόματα
// (ΚΑΨΙΜΙ) και μια λίστα κατάστασης (ΝΟΣΟΚΟΜΕΙΟ). Οι επιλογές φτιάχνουν το ίδιο έντυπο όπως το αλλάζει η μονάδα στο Excel. Μόνο ψεύτικα ονόματα.
import ExcelJS from 'exceljs';

// top: άδειες γραμμές πάνω από όλα· names: ονόματα από την προηγούμενη χρήση στα κελιά ονομάτων· extra: μια νέα υπηρεσία με 2 γραμμές πριν από το ΝΟΣΟΚΟΜΕΙΟ
export async function svForm(o: { top?: number; names?: boolean; extra?: string } = {}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΚΥ'); const t = o.top || 0; ws.getCell(1 + t, 1).value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/2026';
  ['ΥΠΗΡΕΣΙΑ', 'ΝΟ', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'].forEach((x, j) => { ws.getCell(3 + t, 1 + j).value = x; });
  let r = 4 + t;
  const block = (label: string, rows: number, fixed?: string[]) => {
    ws.mergeCells(r, 1, r + rows - 1, 1); ws.getCell(r, 1).value = label;
    for (let i = 0; i < rows; i++) { ws.getCell(r + i, 2).value = (i + 1) + 'ο'; if (fixed) ws.getCell(r + i, 4).value = fixed[i]; else if (o.names) ws.getCell(r + i, 4).value = 'ΧΘΕΣΙΝΟΣ ' + (r + i); }
    r += rows;
  };
  block('ΘΑΛΑΜΟΦΥΛΑΚΕΣ', 3); block('ΚΑΨΙΜΙ', 2, ['ΣΤΑΘΕΡΟΣ ΕΝΑΣ', 'ΣΤΑΘΕΡΟΣ ΔΥΟ']); if (o.extra) block(o.extra, 2); block('ΝΟΣΟΚΟΜΕΙΟ', 2);
  ws.getCell(r + 1, 3).value = 'Ο ΔΙΟΙΚΗΤΗΣ';
  return Buffer.from(await wb.xlsx.writeBuffer());
}
