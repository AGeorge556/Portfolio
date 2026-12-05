import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useMediaQuery } from "../hooks/useMediaQuery";

/** Pointer effects need a real mouse and no reduced-motion request. */
const FX_QUERY = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const FX_SELECTOR = "[data-magnetic], [data-spotlight]";
/** Where the custom cursor steps aside: the hero has its own lens, fields keep the text caret. */
const NATIVE_CURSOR_ZONES = "#hero, input, textarea, select, iframe";
const INTERACTIVE = "a, button, summary, label, [role='button'], [data-magnetic], .project-paper, .cr-piece";

const MAGNET_REACH = 50; // px beyond the button's edge where the pull starts
const MAGNET_STRENGTH = 0.3; // share of the pointer's offset the button follows
const MAGNET_MAX = 12; // px
const TILT_MAX = 5; // degrees
const RING_EASE = 0.22;
const MOVE_EASE = 0.16;
const SPOT_REACH = 140; // px beyond a card's edge where its border starts to light

type Spring = { x: number; y: number; tx: number; ty: number };

const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));
const restingSpring = (): Spring => ({ x: 0, y: 0, tx: 0, ty: 0 });

/** Eases one step toward the target; returns true once it has arrived. */
function stepSpring(s: Spring): boolean {
  s.x += (s.tx - s.x) * MOVE_EASE;
  s.y += (s.ty - s.y) * MOVE_EASE;
  const arrived = Math.abs(s.tx - s.x) < 0.01 && Math.abs(s.ty - s.y) < 0.01;
  if (arrived) Object.assign(s, { x: s.tx, y: s.ty });
  return arrived;
}

/** Points a magnet's target at the pointer while it is within reach, else at rest. */
function aimMagnet(s: Spring, r: DOMRect, x: number, y: number) {
  // Measure from the resting centre: the rect already includes the current pull.
  const dx = x - (r.left + r.width / 2 - s.x);
  const dy = y - (r.top + r.height / 2 - s.y);
  const inReach = Math.hypot(dx, dy) < Math.max(r.width, r.height) / 2 + MAGNET_REACH;
  s.tx = inReach ? clamp(dx * MAGNET_STRENGTH, MAGNET_MAX) : 0;
  s.ty = inReach ? clamp(dy * MAGNET_STRENGTH, MAGNET_MAX) : 0;
}

function placeSpotlight(el: HTMLElement, r: DOMRect, x: number, y: number) {
  const lit =
    x > r.left - SPOT_REACH && x < r.right + SPOT_REACH &&
    y > r.top - SPOT_REACH && y < r.bottom + SPOT_REACH;
  el.style.setProperty("--spot-x", `${(x - r.left).toFixed(1)}px`);
  el.style.setProperty("--spot-y", `${(y - r.top).toFixed(1)}px`);
  el.style.setProperty("--spot-o", lit ? "1" : "0");
}

/**
 * One pointer listener drives four effects: magnetic buttons (`data-magnetic`),
 * cursor-lit card borders (`data-spotlight`), cards that lean with the mouse
 * (`data-tilt`), and a dot-and-ring cursor. Off on touch and reduced motion.
 */
export default function PointerFx() {
  const enabled = useMediaQuery(FX_QUERY);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!enabled || !dot || !ring) return;
    const root = document.documentElement;

    const pointer = { x: -1000, y: -1000, target: null as Element | null, pressed: false };
    const ringPos = { x: -1000, y: -1000 };
    const magnets = new Map<HTMLElement, Spring>();
    const tilts = new Map<HTMLElement, Spring>();
    // Only measure elements on screen: reading a rect inside a content-visibility
    // skipped section would force it to lay out on every mouse move.
    const onScreen = new Set<HTMLElement>();
    let raf = 0;
    let measureQueued = false;
    let targetStale = false; // the page scrolled under a still mouse

    const tick = () => {
      let settled = true;
      ringPos.x += (pointer.x - ringPos.x) * RING_EASE;
      ringPos.y += (pointer.y - ringPos.y) * RING_EASE;
      if (Math.abs(pointer.x - ringPos.x) > 0.1 || Math.abs(pointer.y - ringPos.y) > 0.1) settled = false;
      dot.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0)`;
      ring.style.transform = `translate3d(${ringPos.x.toFixed(1)}px, ${ringPos.y.toFixed(1)}px, 0)`;

      for (const [el, s] of magnets) {
        if (!stepSpring(s)) settled = false;
        // `translate`, not `transform`, so the buttons keep their own hover scale.
        el.style.translate = s.x || s.y ? `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px` : "";
      }
      for (const [el, s] of tilts) {
        if (!stepSpring(s)) settled = false;
        el.style.transform = s.x || s.y
          ? `perspective(1200px) rotateX(${s.x.toFixed(2)}deg) rotateY(${s.y.toFixed(2)}deg)`
          : "";
      }
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const measure = () => {
      measureQueued = false;
      if (targetStale) pointer.target = document.elementFromPoint(pointer.x, pointer.y);
      targetStale = false;
      const { x, y, target } = pointer;

      for (const el of onScreen) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        if (el.hasAttribute("data-magnetic")) {
          const s = magnets.get(el) ?? restingSpring();
          aimMagnet(s, r, x, y);
          magnets.set(el, s);
        }
        if (el.hasAttribute("data-spotlight")) placeSpotlight(el, r, x, y);
      }

      for (const s of tilts.values()) s.tx = s.ty = 0;
      // Held button: the press already flattened this card for its modal; don't re-aim it.
      const card = pointer.pressed ? null : target?.closest<HTMLElement>("[data-tilt]");
      if (card) {
        const r = card.getBoundingClientRect();
        const s = tilts.get(card) ?? restingSpring();
        const nx = clamp(((x - r.left) / r.width) * 2 - 1, 1);
        const ny = clamp(((y - r.top) / r.height) * 2 - 1, 1);
        s.tx = -ny * TILT_MAX; // rotateX: the edge under the mouse dips away
        s.ty = nx * TILT_MAX; // rotateY
        tilts.set(card, s);
      }

      const showFxCursor = !!target && !target.closest(NATIVE_CURSOR_ZONES);
      root.classList.toggle("fx-cursor", showFxCursor);
      ring.classList.toggle("is-visible", showFxCursor);
      dot.classList.toggle("is-visible", showFxCursor);
      ring.classList.toggle("is-active", !!target?.closest(INTERACTIVE));
      kick();
    };
    const queueMeasure = () => {
      if (measureQueued) return;
      measureQueued = true;
      requestAnimationFrame(measure);
    };

    const visibility = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        if (e.isIntersecting) onScreen.add(el);
        else onScreen.delete(el);
      }
      queueMeasure();
    }, { rootMargin: "200px" });
    const observed = new WeakSet<Element>();
    const scan = () => {
      document.querySelectorAll(FX_SELECTOR).forEach((el) => {
        if (observed.has(el)) return;
        observed.add(el);
        visibility.observe(el);
      });
    };
    // Lazy sections mount their buttons and cards after this effect runs.
    const mutations = new MutationObserver(scan);
    mutations.observe(document.body, { childList: true, subtree: true });
    scan();

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.target = e.target as Element;
      pointer.pressed = e.buttons !== 0;
      queueMeasure();
    };
    const onScroll = () => {
      targetStale = pointer.target !== null;
      queueMeasure();
    };
    const onDown = (e: PointerEvent) => {
      ring.classList.add("is-down");
      // Flatten a tilted card before its click opens the modal, so the
      // layout animation starts from the card's real box, not a skewed one.
      const card = (e.target as Element).closest<HTMLElement>("[data-tilt]");
      const s = card && tilts.get(card);
      if (card && s) {
        Object.assign(s, restingSpring());
        card.style.transform = "";
      }
    };
    const onUp = () => ring.classList.remove("is-down");
    const onLeave = () => {
      pointer.target = null;
      pointer.x = pointer.y = -1000; // releases every magnet and spotlight
      queueMeasure();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    root.addEventListener("pointerleave", onLeave);

    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("scroll", onScroll);
      root.removeEventListener("pointerleave", onLeave);
      visibility.disconnect();
      mutations.disconnect();
      cancelAnimationFrame(raf);
      root.classList.remove("fx-cursor");
      for (const el of magnets.keys()) el.style.translate = "";
      for (const el of tilts.keys()) el.style.transform = "";
      for (const el of onScreen) el.style.removeProperty("--spot-o");
    };
  }, [enabled]);

  if (!enabled) return null;
  return createPortal(
    <>
      <div ref={ringRef} className="fx-cursor-ring" aria-hidden="true" />
      <div ref={dotRef} className="fx-cursor-dot" aria-hidden="true" />
    </>,
    document.body,
  );
}
