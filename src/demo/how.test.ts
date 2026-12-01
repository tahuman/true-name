import { describe, expect, it } from "vitest";
import { wireHowDialog } from "./how.js";
import type { DialogLike, Focusable, Listens } from "./how.js";

// Plain fake elements: they record listeners, and the page's one focused element is kept in `focus.current`.
type Listener = (event: { readonly target: unknown }) => void;

interface Focus {
  current: unknown;
}

class FakeElement implements Listens, Focusable {
  private readonly listeners = new Map<string, Listener[]>();

  constructor(
    readonly name: string,
    protected readonly focusState: Focus,
  ) {}

  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }

  focus(): void {
    this.focusState.current = this;
  }

  /** Runs the listeners of `type` on this element with `target` as the event target (as if it bubbled here). */
  fire(type: string, target: unknown = this): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener({ target });
    }
  }

  listenerCount(type: string): number {
    return this.listeners.get(type)?.length ?? 0;
  }
}

/** A dialog like the browser's: showModal opens it, close() closes it and fires "close" once. */
class FakeDialog extends FakeElement implements DialogLike {
  open = false;
  showModalCalls = 0;

  showModal(): void {
    if (this.open) {
      throw new Error("showModal on an open dialog");
    }
    this.showModalCalls += 1;
    this.open = true;
  }

  close(): void {
    if (!this.open) {
      return;
    }
    this.open = false;
    this.fire("close");
  }
}

function setup() {
  const focus: Focus = { current: null };
  const button = new FakeElement("how-button", focus);
  const dialog = new FakeDialog("how", focus);
  const heading = new FakeElement("how-heading", focus);
  const close = new FakeElement("how-close", focus);
  // Something inside the box, standing for the list, a step or the text in it.
  const inside = new FakeElement("how-steps", focus);
  wireHowDialog({ button, dialog, heading, close });

  /** A click on the how button, as from a pointer or from Enter or Space. */
  const pressButton = (): void => {
    button.focus();
    button.fire("click");
  };
  /** A pointer press on `down` and its release on `up`; the click lands on the dialog when they differ. */
  const pointer = (down: FakeElement, up: FakeElement): void => {
    dialog.fire("pointerdown", down);
    dialog.fire("click", down === up ? up : dialog);
  };
  /** A click on Close: the event bubbles from Close to the dialog. */
  const pressClose = (): void => {
    close.fire("click");
    dialog.fire("click", close);
  };
  return { focus, button, dialog, heading, close, inside, pressButton, pointer, pressClose };
}

describe("how it works dialog (17.3)", () => {
  it("16.3: is closed after wiring; wiring does not open it", () => {
    const { dialog, focus } = setup();
    expect(dialog.open).toBe(false);
    expect(dialog.showModalCalls).toBe(0);
    expect(focus.current).toBeNull();
  });

  it("16.2, 16.8: the how button opens it as a modal and moves the focus to how-heading", () => {
    const { dialog, heading, focus, pressButton } = setup();
    pressButton();
    expect(dialog.open).toBe(true);
    expect(dialog.showModalCalls).toBe(1);
    expect(focus.current).toBe(heading);
  });

  it("does not call showModal again when the button is pressed while it is open", () => {
    const { dialog, button, pressButton } = setup();
    pressButton();
    button.fire("click");
    expect(dialog.showModalCalls).toBe(1);
    expect(dialog.open).toBe(true);
  });

  it("16.9, 16.10: Close closes it and the focus goes back to the how button", () => {
    const { dialog, button, focus, pressButton, pressClose } = setup();
    pressButton();
    pressClose();
    expect(dialog.open).toBe(false);
    expect(focus.current).toBe(button);
  });

  it("16.9, 16.10: Esc (the browser closes the dialog) puts the focus back on the how button", () => {
    const { dialog, button, focus, pressButton } = setup();
    pressButton();
    // The browser's Esc handling closes the dialog, which fires "close".
    dialog.close();
    expect(dialog.open).toBe(false);
    expect(focus.current).toBe(button);
  });

  it("16.9, 16.10: a press and release outside the box closes it and the focus goes back to the how button", () => {
    const { dialog, button, focus, pressButton, pointer } = setup();
    pressButton();
    pointer(dialog, dialog);
    expect(dialog.open).toBe(false);
    expect(focus.current).toBe(button);
  });

  it("a click inside the box does not close it", () => {
    const { dialog, heading, inside, focus, pressButton, pointer } = setup();
    pressButton();
    pointer(inside, inside);
    expect(dialog.open).toBe(true);
    expect(focus.current).toBe(heading);
  });

  it("a press inside the box that is released outside (selecting text) does not close it", () => {
    const { dialog, inside, pressButton, pointer } = setup();
    pressButton();
    pointer(inside, dialog);
    expect(dialog.open).toBe(true);
  });

  it("a press outside that is released inside does not close it", () => {
    const { dialog, inside, pressButton } = setup();
    pressButton();
    dialog.fire("pointerdown", dialog);
    dialog.fire("click", inside);
    expect(dialog.open).toBe(true);
  });

  it("opens and closes the same way a second time", () => {
    const { dialog, button, heading, focus, pressButton, pressClose, pointer } = setup();
    pressButton();
    pressClose();
    pressButton();
    expect(dialog.open).toBe(true);
    expect(focus.current).toBe(heading);
    pointer(dialog, dialog);
    expect(dialog.open).toBe(false);
    expect(focus.current).toBe(button);
    expect(dialog.showModalCalls).toBe(2);
  });

  it("listens only to clicks, pointer presses and close; no key handling of its own", () => {
    const { button, dialog, close } = setup();
    expect(button.listenerCount("click")).toBe(1);
    expect(close.listenerCount("click")).toBe(1);
    expect(dialog.listenerCount("pointerdown")).toBe(1);
    expect(dialog.listenerCount("click")).toBe(1);
    expect(dialog.listenerCount("close")).toBe(1);
    expect(dialog.listenerCount("keydown")).toBe(0);
  });
});
