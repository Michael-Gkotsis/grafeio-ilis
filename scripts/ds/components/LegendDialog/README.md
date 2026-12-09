# LegendDialog

Two ready dialogs built on **Dialog**:

- `LegendDialog` (`shared/ui/LegendDialog.tsx`, Shift+F1): explains every status code and what it does in the app, and lists the keyboard shortcuts. It is built from the same table the rules use (`TYPES`), so it cannot drift from them.
- `UnsavedDialog` (`shared/ui/UnsavedDialog.tsx`): «close with work not added?». It offers «add now» (`saveLabel`, disabled when `canSave` is false), «close without adding» (`discardLabel`) and «back»; Esc and a click outside mean «back», and the cursor returns to where the user was typing.

## Look and states

As **Dialog**. In `UnsavedDialog` the buttons are «close without adding» (`ghost`), «back» (`outline`) and «add now» (main, disabled while `canSave` is false); the focus starts on «add now», or on «back» when it cannot add.

## When to use

- `LegendDialog`: from Shift+F1, wherever the user needs the meaning of a code.
- `UnsavedDialog`: when a dialog with a form that adds rows (a leave, a penalty) closes while a row is written but not added.

## When not to use

- `UnsavedDialog` for a form saved as a whole: **Dialog** with `dirty` asks by itself.
- `LegendDialog` for help about a screen: the guide («Οδηγός χρήσης»).

## Do and don't

- **Do** name the work in the question: «Κλείσιμο χωρίς να μπει η άδεια;».
- **Don't** make the legend by hand: add a code to `TYPES` and it shows here.
