// Motion of the demo page: eye tracking and the first sight of the Banish now cards.
// The look of the motion (keyframes, classes) is in style.css. Everything here stops under reduced motion.

/** The most a pupil moves toward the pointer, in CSS pixels. */
const MAX_PUPIL_SHIFT = 3;

/** Wait before the cards burst in, so the dark pulse has started, in milliseconds. */
const BURST_DELAY_MS = 180;

/** Gap between two cards bursting in, in milliseconds. */
const BURST_STEP_MS = 90;

/** The class that hides the cards until their first sight. The reduced-motion rules in style.css override it. */
const UNSEEN_CLASS = "unseen";

/** True while the browser setting "reduced motion" is on. Read at each call, so a change takes effect at once. */
export function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The pupil groups of every drawing on the page. */
function pupils(): readonly SVGElement[] {
  return [...document.querySelectorAll(".pu")].filter(
    (element): element is SVGElement => element instanceof SVGElement,
  );
}

/** The drawings whose eyes follow the pointer: card pictures, row thumbnails, tile pictures and the level 1 mood. */
function drawings(): readonly SVGSVGElement[] {
  return [...document.querySelectorAll(".art svg, .thumb svg, .tile-art svg, .mood-1 .mood-art svg")].filter(
    (element): element is SVGSVGElement => element instanceof SVGSVGElement,
  );
}

/**
 * Makes the pupils of the drawings in view follow the pointer, up to 3 px.
 * One listener, and at most one animation frame per pointer move. Does nothing while reduced motion is on.
 */
export function startEyeTracking(): void {
  let pointerX = 0;
  let pointerY = 0;
  let framePending = false;
  let moved = false;

  const resetPupils = (): void => {
    for (const pupil of pupils()) {
      pupil.style.transform = "";
    }
    moved = false;
  };

  const update = (): void => {
    framePending = false;
    if (reducedMotion()) {
      return;
    }
    for (const drawing of drawings()) {
      const box = drawing.getBoundingClientRect();
      // Skip drawings that are not shown (closed rows) and drawings outside the window.
      if ((box.width === 0 && box.height === 0) || box.bottom < 0 || box.top > window.innerHeight) {
        continue;
      }
      const dx = pointerX - (box.left + box.width / 2);
      const dy = pointerY - (box.top + box.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      const shift = Math.min(MAX_PUPIL_SHIFT, distance / 60);
      const transform = `translate(${(dx / distance) * shift}px, ${(dy / distance) * shift}px)`;
      for (const pupil of drawing.querySelectorAll(".pu")) {
        if (pupil instanceof SVGElement) {
          pupil.style.transform = transform;
        }
      }
    }
    moved = true;
  };

  window.addEventListener("pointermove", (event) => {
    if (reducedMotion()) {
      // The setting was switched on while the page was open: put the pupils back once.
      if (moved) {
        resetPupils();
      }
      return;
    }
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!framePending) {
      framePending = true;
      window.requestAnimationFrame(update);
    }
  });
}

/** After this long from the start, the cards are shown even if their first sight never happened, in milliseconds. */
export const FIRST_SIGHT_LIMIT_MS = 3000;

/** The class list operations the first sight needs (a subset of DOMTokenList). */
export interface ClassListLike {
  add(name: string): void;
  remove(name: string): void;
  contains(name: string): boolean;
}

/** One Banish now card, as far as the first sight touches it. */
export interface FirstSightCard {
  readonly classList: ClassListLike;
  readonly style: { animationDelay: string };
}

/**
 * What the first sight needs from the page. The browser version is built by `startFirstSight`;
 * tests pass a fake one, so the rule "the cards are never left hidden" can be checked without a browser.
 */
export interface FirstSightPage {
  /** The class list of the Banish now card list. */
  readonly listClasses: ClassListLike;
  /** The cards in the list at the moment of the call (an answer may have redrawn them). */
  cards(): readonly FirstSightCard[];
  reducedMotion(): boolean;
  /**
   * Calls `onSeen` when the top edge of the card list comes into view.
   * Returns a function that stops watching, or null when the browser cannot watch.
   */
  watch(onSeen: () => void): (() => void) | null;
  /** Runs `run` after `ms` milliseconds. */
  later(ms: number, run: () => void): void;
  /** Starts the one dark pulse over the page. */
  darken(): void;
}

/**
 * The first time the Banish now cards come into view, the page darkens once and the cards burst in one by one.
 * Happens once per page load: cards drawn later are never hidden again.
 * Nothing is hidden under reduced motion or when the page cannot watch the list.
 * Safety: FIRST_SIGHT_LIMIT_MS after the start the cards are shown in any case, so they can never stay hidden.
 */
export function runFirstSight(page: FirstSightPage): void {
  if (page.reducedMotion()) {
    return;
  }
  let seen = false;
  let stopWatching: (() => void) | null = null;

  const showCards = (): void => {
    page.listClasses.remove(UNSEEN_CLASS);
  };

  stopWatching = page.watch(() => {
    if (seen) {
      return;
    }
    seen = true;
    stopWatching?.();
    if (page.reducedMotion()) {
      showCards();
      return;
    }
    page.darken();
    page.later(BURST_DELAY_MS, () => {
      // The safety rule may have shown the cards already; a burst now would hide them again for a moment.
      if (!page.listClasses.contains(UNSEEN_CLASS)) {
        return;
      }
      page.cards().forEach((card, index) => {
        card.style.animationDelay = `${index * BURST_STEP_MS}ms`;
        card.classList.add("burst");
      });
      showCards();
    });
  });
  if (stopWatching === null) {
    // The page cannot watch the list, so nothing is hidden.
    return;
  }
  page.listClasses.add(UNSEEN_CLASS);
  // The watcher may already have fired while it was being set up.
  if (seen) {
    stopWatching();
  }

  page.later(FIRST_SIGHT_LIMIT_MS, () => {
    stopWatching?.();
    showCards();
  });
}

/** Starts the first sight for the Banish now card list on the real page. */
export function startFirstSight(cardList: HTMLElement): void {
  runFirstSight({
    listClasses: cardList.classList,
    cards: () =>
      [...cardList.children].filter((card): card is HTMLElement => card instanceof HTMLElement),
    reducedMotion,
    watch: (onSeen) => {
      if (typeof IntersectionObserver === "undefined") {
        return null;
      }
      // Threshold 0: the first pixel in view counts. A long list (phones) can never be a set share in view.
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            onSeen();
          }
        },
        { threshold: 0 },
      );
      observer.observe(cardList);
      return () => {
        observer.disconnect();
      };
    },
    later: (ms, run) => {
      window.setTimeout(run, ms);
    },
    darken: () => {
      document.querySelector(".scare")?.classList.add("go");
    },
  });
}
