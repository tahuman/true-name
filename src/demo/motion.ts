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

/** The drawings that show a face: card pictures, row thumbnails and tile pictures. */
function drawings(): readonly SVGSVGElement[] {
  return [...document.querySelectorAll(".art svg, .thumb svg, .tile-art svg")].filter(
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

/**
 * The first time the Banish now cards come into view, the page darkens once and the cards burst in one by one.
 * Happens once per page load: cards drawn later are never hidden again.
 * Nothing is started, and nothing is hidden, under reduced motion or when IntersectionObserver is missing.
 */
export function startFirstSight(cardList: HTMLElement): void {
  if (reducedMotion() || typeof IntersectionObserver === "undefined") {
    return;
  }
  cardList.classList.add(UNSEEN_CLASS);

  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) {
        return;
      }
      observer.disconnect();
      if (reducedMotion()) {
        cardList.classList.remove(UNSEEN_CLASS);
        return;
      }
      document.querySelector(".scare")?.classList.add("go");
      window.setTimeout(() => {
        // The cards are read now, because an answer may have redrawn them while the page was darkening.
        [...cardList.children].forEach((card, index) => {
          if (card instanceof HTMLElement) {
            card.style.animationDelay = `${index * BURST_STEP_MS}ms`;
            card.classList.add("burst");
          }
        });
        cardList.classList.remove(UNSEEN_CLASS);
      }, BURST_DELAY_MS);
    },
    { threshold: 0.15 },
  );
  observer.observe(cardList);
}
