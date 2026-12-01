/*
  The how it works dialog: the how button opens it as a modal, Close and a click outside close it,
  and every close (also Esc, which the browser handles) puts the focus back on the button.
  The elements come in through small structural types, so the tests can run this with plain fake elements.
  Nothing is saved: the open or closed state lives only in the dialog element.
*/

/** What the wiring needs from an element: listeners whose event has a target. */
export interface Listens {
  addEventListener(type: string, listener: (event: { readonly target: unknown }) => void): void;
}

export interface Focusable {
  focus(): void;
}

/** The parts of a native dialog element that the wiring uses. */
export interface DialogLike extends Listens {
  readonly open: boolean;
  showModal(): void;
  close(): void;
}

export interface HowParts {
  /** The how button in the title row. */
  readonly button: Listens & Focusable;
  /** The dialog. Its content is one inner box that fills it, so a click on the dialog itself is on the backdrop. */
  readonly dialog: DialogLike;
  /** how-heading; it has tabindex="-1" so it can take the focus. */
  readonly heading: Focusable;
  /** The Close button. */
  readonly close: Listens;
}

/** Wires the how dialog. It is not opened here: only a press on the how button opens it. */
export function wireHowDialog({ button, dialog, heading, close }: HowParts): void {
  // True when the last pointer press landed on the backdrop. A press inside the box that is released outside
  // (for example while selecting text) must not close the dialog.
  let pressedOutside = false;

  button.addEventListener("click", () => {
    if (dialog.open) {
      return;
    }
    dialog.showModal();
    // The heading, not the Close button, so a screen reader starts at the top of the explanation.
    heading.focus();
  });

  close.addEventListener("click", () => {
    dialog.close();
  });

  dialog.addEventListener("pointerdown", (event) => {
    pressedOutside = event.target === dialog;
  });

  dialog.addEventListener("click", (event) => {
    const outside = event.target === dialog && pressedOutside;
    pressedOutside = false;
    if (outside) {
      dialog.close();
    }
  });

  // Fired for every way of closing: Close, a click outside and Esc.
  dialog.addEventListener("close", () => {
    button.focus();
  });
}
