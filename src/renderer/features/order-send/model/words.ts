// The words of «Εντολή για «<γραφείο>»» (L3.5c): pure, so a test reads them with no screen.
//
// Purpose: `orderTitle`, `orderIntro`, `orderDone`, `orderSendError`.
// Does NOT: send (ui/OrderDialog.tsx) or know the command.
// Owner layer: renderer/features/order-send. Covering test: test/levels-scope-orders.test.ts.

/** The title of the dialog. */
export const orderTitle = (name: string): string => 'Εντολή για «' + (name || 'γραφείο') + '»';

/** The sentence under the title: the copy does not change now. */
export const orderIntro = (name: string): string =>
  'Δεν αλλάζει τώρα. Γίνεται στο γραφείο «' + (name || 'γραφείο') + '» όταν πάρει την απάντηση με το επόμενο πακέτο.';

/** The toast after a sent order; `text` is what main says the order does. */
export const orderDone = (name: string, text: string): string => 'Εντολή για «' + (name || 'γραφείο') + '»: ' + text;

/** The error line of a refused order. */
export const orderSendError = (error: string): string => error || 'Η εντολή δεν στάλθηκε.';
