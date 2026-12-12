import { useCallback, useEffect, useRef, useState } from "react";

/** A pause this long between wheel events means a new gesture. */
const GESTURE_GAP_MS = 120;
/** One step's scroll animation; a wheel that keeps turning may step again after it. */
const STEP_MS = 600;
/** Trackpad inertia fades below this; a real wheel notch does not. */
const MIN_REPEAT_DELTA = 20;
/** A finger has to travel this far before it counts as a swipe. */
const SWIPE_PX = 32;
/** Share of a step already scrolled when the next role takes over. */
const SWITCH_AT = 0.2;

const KEY_DIRECTION: Record<string, 1 | -1 | undefined> = {
  ArrowDown: 1,
  PageDown: 1,
  " ": 1,
  ArrowUp: -1,
  PageUp: -1,
};

/**
 * One scroll gesture = one role, for a sticky stage inside a tall track.
 * While the stage is pinned, swipes, wheel and keys all step here (CSS turns native
 * panning off through data-pinned). Scroll snapping (.exp-snap) only catches the
 * momentum of a swipe that began outside the stage.
 */
export function useRoleSnap(steps: number) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const locate = useCallback(() => {
    const track = trackRef.current!;
    const length = track.offsetHeight - stageRef.current!.offsetHeight;
    const scrolled = -track.getBoundingClientRect().top;
    const step = length / (steps - 1);
    return { scrolled, step, position: scrolled / step, pinned: scrolled > -1 && scrolled < length + 1 };
  }, [steps]);

  const goTo = useCallback((index: number) => {
    const { scrolled, step } = locate();
    window.scrollTo({ top: window.scrollY - scrolled + index * step, behavior: "smooth" });
  }, [locate]);

  useEffect(() => {
    const track = trackRef.current!;
    const clampIndex = (i: number) => Math.min(steps - 1, Math.max(0, i));
    const coarse = window.matchMedia("(pointer: coarse)");

    let aim = 0;
    let steppedAt = -STEP_MS;
    /** Moves one role, or on past the stage from its first or last role. */
    const stepBy = (direction: number) => {
      const now = performance.now();
      // Mid-animation the position lags behind, so count from where it is heading
      const from = now - steppedAt < STEP_MS ? aim : Math.round(locate().position);
      steppedAt = now;
      aim = clampIndex(from + direction);
      if (aim === from + direction) goTo(aim);
      else if (direction > 0) window.scrollBy({ top: track.getBoundingClientRect().bottom, behavior: "smooth" });
      else window.scrollBy({ top: -0.7 * window.innerHeight, behavior: "smooth" });
    };

    let previous = -Infinity;
    const onScroll = () => {
      const { scrolled, position, pinned } = locate();
      track.toggleAttribute("data-pinned", pinned);
      if (scrolled === previous) return;
      const next = scrolled > previous ? Math.floor(position + 1 - SWITCH_AT) : Math.ceil(position - 1 + SWITCH_AT);
      previous = scrolled;
      setActive(clampIndex(next));
    };

    let wheelAt = 0;
    let wheelDelta = 0;
    let leaving = false; // scrolling out past the first or last role
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !e.cancelable || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const now = performance.now();
      const size = Math.abs(e.deltaY);
      const newGesture = now - wheelAt > GESTURE_GAP_MS;
      const stillTurning = size >= wheelDelta && size > MIN_REPEAT_DELTA;
      wheelAt = now;
      wheelDelta = size;
      if (newGesture) leaving = false;

      const { position, pinned } = locate();
      if (!pinned || leaving) return;
      if (now - steppedAt < STEP_MS || !(newGesture || stillTurning)) {
        e.preventDefault();
        return;
      }
      const target = Math.round(position) + Math.sign(e.deltaY);
      if (target !== clampIndex(target)) {
        leaving = true;
        return;
      }
      e.preventDefault();
      stepBy(Math.sign(e.deltaY));
    };

    let touch: { x: number; y: number } | null = null;
    const onTouchStart = (e: TouchEvent) => {
      const ours = e.touches.length === 1 && track.hasAttribute("data-pinned");
      touch = ours ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!touch) return;
      const dx = touch.x - e.touches[0].clientX;
      const dy = touch.y - e.touches[0].clientY;
      if (Math.abs(dy) < SWIPE_PX || Math.abs(dx) > Math.abs(dy)) return;
      touch = null; // one step per swipe, however long
      stepBy(Math.sign(dy));
    };

    // A swipe that began outside may carry past the first role it meets: bring it back
    // to the edge it came in through, now or once its momentum has run out (onScrollEnd).
    let outsideFrom: number | null = null;
    let entryEdge: number | null = null;
    const onAnyTouchStart = () => {
      entryEdge = null;
      outsideFrom = track.hasAttribute("data-pinned") ? null : locate().scrolled;
    };
    const onAnyTouchEnd = () => {
      if (outsideFrom === null) return;
      entryEdge = outsideFrom < 0 ? 0 : steps - 1;
      outsideFrom = null;
      if (locate().pinned) goTo(entryEdge);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const keyDirection = KEY_DIRECTION[e.key];
      if (!keyDirection || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as Element;
      if (el.closest("dialog, input, textarea, select") || (e.key === " " && el.closest("a, button"))) return;
      const direction = e.key === " " && e.shiftKey ? -1 : keyDirection;
      const { position, pinned } = locate();
      const target = Math.round(position) + direction;
      if (!pinned || target !== clampIndex(target)) return;
      e.preventDefault();
      if (!e.repeat) stepBy(direction);
    };

    // Inertia, a dragged scrollbar or a resize can stop between two roles: settle on the nearest
    const onScrollEnd = () => {
      if (coarse.matches && entryEdge === null) return; // CSS snapping already did
      const { position, step, pinned } = locate();
      const nearest = entryEdge ?? Math.round(position);
      if (pinned && Math.abs(position - nearest) * step > 2) goTo(nearest);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scrollend", onScrollEnd);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("touchstart", onAnyTouchStart, { passive: true });
    window.addEventListener("touchend", onAnyTouchEnd, { passive: true });
    track.addEventListener("wheel", onWheel, { passive: false });
    track.addEventListener("touchstart", onTouchStart, { passive: true });
    track.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("scrollend", onScrollEnd);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("touchstart", onAnyTouchStart);
      window.removeEventListener("touchend", onAnyTouchEnd);
      track.removeEventListener("wheel", onWheel);
      track.removeEventListener("touchstart", onTouchStart);
      track.removeEventListener("touchmove", onTouchMove);
    };
  }, [steps, locate, goTo]);

  return { trackRef, stageRef, active, goTo };
}
