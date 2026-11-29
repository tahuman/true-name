import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { pbtParams } from "../test-support/num-runs.js";
import { FIRST_SIGHT_LIMIT_MS, runFirstSight } from "./motion.js";
import type { ClassListLike, FirstSightCard, FirstSightPage } from "./motion.js";

// A fake page with a virtual clock, so the first sight can be run without a browser.

class FakeClassList implements ClassListLike {
  private readonly names = new Set<string>();
  add(name: string): void {
    this.names.add(name);
  }
  remove(name: string): void {
    this.names.delete(name);
  }
  contains(name: string): boolean {
    return this.names.has(name);
  }
}

interface FakeOptions {
  readonly reduced?: boolean;
  /** False: the page cannot watch the list (no IntersectionObserver). */
  readonly canWatch?: boolean;
  /** Fire the watcher already while it is being set up (the list is in view at once). */
  readonly seenAtOnce?: boolean;
  readonly cardCount?: number;
}

function fakePage(options: FakeOptions = {}) {
  const listClasses = new FakeClassList();
  const cards: FirstSightCard[] = Array.from({ length: options.cardCount ?? 3 }, () => ({
    classList: new FakeClassList(),
    style: { animationDelay: "" },
  }));
  let now = 0;
  const timers: { at: number; run: () => void }[] = [];
  let onSeen: (() => void) | null = null;
  let watching = false;
  let darkened = 0;

  const page: FirstSightPage = {
    listClasses,
    cards: () => cards,
    reducedMotion: () => options.reduced ?? false,
    watch: (callback) => {
      if (options.canWatch === false) {
        return null;
      }
      onSeen = callback;
      watching = true;
      if (options.seenAtOnce === true) {
        callback();
      }
      return () => {
        watching = false;
      };
    },
    later: (ms, run) => {
      timers.push({ at: now + ms, run });
    },
    darken: () => {
      darkened += 1;
    },
  };

  /** Moves the clock forward and runs every timer that is due, in time order. */
  const advance = (ms: number): void => {
    const until = now + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      const next = timers[0];
      if (next === undefined || next.at > until) {
        break;
      }
      timers.shift();
      now = next.at;
      next.run();
    }
    now = until;
  };

  return {
    page,
    cards,
    advance,
    /** The card list comes into view (the watcher fires, if it is still watching). */
    see: () => {
      if (watching) {
        onSeen?.();
      }
    },
    hidden: () => listClasses.contains("unseen"),
    watching: () => watching,
    darkened: () => darkened,
    pendingTimers: () => timers.length,
  };
}

describe("first sight of the Banish now cards", () => {
  it("12.7: hides nothing under reduced motion", () => {
    const fake = fakePage({ reduced: true });
    runFirstSight(fake.page);
    expect(fake.hidden()).toBe(false);
    expect(fake.watching()).toBe(false);
    expect(fake.pendingTimers()).toBe(0);
  });

  it("12.7: hides nothing when the page cannot watch the list", () => {
    const fake = fakePage({ canWatch: false });
    runFirstSight(fake.page);
    expect(fake.hidden()).toBe(false);
  });

  it("12.3: when the list comes into view, darkens once, then bursts the cards in one by one and shows them", () => {
    const fake = fakePage({ cardCount: 3 });
    runFirstSight(fake.page);
    expect(fake.hidden()).toBe(true);

    fake.advance(500);
    fake.see();
    fake.see();
    expect(fake.darkened()).toBe(1);
    expect(fake.watching()).toBe(false);
    expect(fake.hidden()).toBe(true);

    fake.advance(180);
    expect(fake.hidden()).toBe(false);
    expect(fake.cards.map((card) => card.classList.contains("burst"))).toEqual([true, true, true]);
    expect(fake.cards.map((card) => card.style.animationDelay)).toEqual(["0ms", "90ms", "180ms"]);
  });

  it("12.3: a list that is in view at once is handled like a later first sight", () => {
    const fake = fakePage({ seenAtOnce: true });
    runFirstSight(fake.page);
    expect(fake.watching()).toBe(false);
    expect(fake.darkened()).toBe(1);
    fake.advance(180);
    expect(fake.hidden()).toBe(false);
  });

  it("12.3: shows the cards after 3 seconds even if the list never comes into view, without a burst", () => {
    const fake = fakePage();
    runFirstSight(fake.page);
    fake.advance(FIRST_SIGHT_LIMIT_MS - 1);
    expect(fake.hidden()).toBe(true);
    fake.advance(1);
    expect(fake.hidden()).toBe(false);
    expect(fake.watching()).toBe(false);
    expect(fake.cards.some((card) => card.classList.contains("burst"))).toBe(false);

    // A late first sight changes nothing.
    fake.see();
    fake.advance(1000);
    expect(fake.darkened()).toBe(0);
    expect(fake.hidden()).toBe(false);
  });

  it("12.3: a first sight just before the limit does not hide the cards again after the limit showed them", () => {
    const fake = fakePage();
    runFirstSight(fake.page);
    fake.advance(FIRST_SIGHT_LIMIT_MS - 50);
    fake.see();
    fake.advance(50);
    expect(fake.hidden()).toBe(false);
    fake.advance(1000);
    expect(fake.hidden()).toBe(false);
    expect(fake.cards.some((card) => card.classList.contains("burst"))).toBe(false);
  });

  it("12.3: for any moment of first sight, or none, the cards are shown by the limit and stay shown", () => {
    fc.assert(
      fc.property(
        fc.option(fc.integer({ min: 0, max: 6000 }), { nil: undefined }),
        fc.boolean(),
        fc.integer({ min: 0, max: 10 }),
        (seenAt, seenAtOnce, cardCount) => {
          const fake = fakePage({ seenAtOnce, cardCount });
          runFirstSight(fake.page);
          if (seenAt !== undefined) {
            fake.advance(seenAt);
            fake.see();
          }
          // At the limit (measured from the start) the cards are shown, whatever happened before.
          const elapsed = seenAt ?? 0;
          if (elapsed <= FIRST_SIGHT_LIMIT_MS) {
            fake.advance(FIRST_SIGHT_LIMIT_MS - elapsed);
            expect(fake.hidden()).toBe(false);
          }
          fake.advance(10_000);
          expect(fake.hidden()).toBe(false);
          expect(fake.pendingTimers()).toBe(0);
          expect(fake.watching()).toBe(false);
          expect(fake.darkened()).toBeLessThanOrEqual(1);
        },
      ),
      pbtParams(),
    );
  });
});
