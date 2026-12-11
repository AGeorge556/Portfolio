import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  motion,
  motionValue,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ExternalLink } from "lucide-react";
import { certifications, education, experience } from "../data";
import { useMediaQuery } from "../hooks/useMediaQuery";
import CertificatesRoom from "./certificates/CertificatesRoom";
import { certificates } from "./certificates/roomData";

const VISIBLE_HIGHLIGHTS = 3;

/** Below this width the stage stacks: rail across the top, the role underneath. */
const STACKED_QUERY = "(max-width: 899px)";
/**
 * Where the scroll-driven stage runs: wide windows, and phones held upright.
 * Short windows (landscape phones) and reduced motion get the static timeline.
 */
const PINNED_QUERY = [
  "(min-width: 900px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)",
  "(max-width: 899px) and (min-height: 540px) and (prefers-reduced-motion: no-preference)",
].join(", ");

const credentialPrograms = certifications.filter((group) => group.credential);

type Entry = {
  key: string;
  when: string;
  heading: string;
  role: string;
  highlights: string[];
  technologies: string[];
  current: boolean;
};

const entries: Entry[] = [
  ...experience.map((job) => ({
    key: job.company,
    when: job.period,
    heading: job.company,
    role: `${job.title} · ${job.location}`,
    highlights: job.highlights,
    technologies: job.technologies,
    current: job.current,
  })),
  {
    key: education.university,
    when: `Graduated ${education.graduated}`,
    heading: education.university,
    role: `${education.degree} · ${education.location}`,
    highlights: [`Graduation project: ${education.gradProject}`],
    technologies: [],
    current: false,
  },
];

const STEPS = entries.length;
// Width (in progress units) of each panel fade and of each marker hop
const FADE = 0.25 / STEPS;
/** Scroll distance per role, as a share of the stage height (feeds .exp-track's height). */
const STEP_SHARE = 0.6;

// The marker rests on stop k while entry k is readable and hops to k + 1
// exactly while the panels cross-fade around boundary (k + 1) / STEPS.
const markerInput = [0];
const markerOutput = [0];
for (let k = 1; k < STEPS; k++) {
  markerInput.push(k / STEPS - FADE, k / STEPS + FADE);
  markerOutput.push(k - 1, k);
}
markerInput.push(1);
markerOutput.push(STEPS - 1);

function EntryContent({ entry }: { entry: Entry }) {
  const shown = entry.highlights.slice(0, VISIBLE_HIGHLIGHTS);
  const rest = entry.highlights.slice(VISIBLE_HIGHLIGHTS);
  return (
    <>
      <h3 className="exp-company">{entry.heading}</h3>
      <p className="exp-role">{entry.role}</p>
      <ul className="exp-highlights">
        {shown.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {rest.length > 0 && (
        <details className="exp-more">
          <summary>
            <span className="exp-more-closed">Show {rest.length} more</span>
            <span className="exp-more-open">Show less</span>
          </summary>
          <ul className="exp-highlights">
            {rest.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      )}
      {entry.technologies.length > 0 && (
        <ul className="exp-tech tech-chips">
          {entry.technologies.map((tech) => (
            <li key={tech} className="tech-chip-compact">{tech}</li>
          ))}
        </ul>
      )}
    </>
  );
}

function ExperienceTimeline() {
  return (
    <ol className="exp-timeline">
      {entries.map((entry) => (
        <li key={entry.key} className={entry.current ? "exp-item exp-item--current" : "exp-item"}>
          <p className="exp-when">{entry.when}</p>
          <div className="exp-body">
            <EntryContent entry={entry} />
          </div>
        </li>
      ))}
    </ol>
  );
}

function StagePanel({
  entry,
  index,
  progress,
  pan,
  active,
  onFocusInactive,
}: {
  entry: Entry;
  index: number;
  progress: MotionValue<number>;
  pan: MotionValue<number>;
  active: boolean;
  onFocusInactive: () => void;
}) {
  const start = index / STEPS;
  const end = (index + 1) / STEPS;
  const input = [start, start + FADE, end - FADE, end];
  const first = index === 0;
  const last = index === STEPS - 1;
  const opacity = useTransform(progress, input, [first ? 1 : 0, 1, 1, last ? 1 : 0]);
  const y = useTransform(progress, input, [first ? 0 : 48, 0, 0, last ? 0 : -48]);
  return (
    <motion.div
      className={active ? "exp-panel is-active" : "exp-panel"}
      style={{ opacity, y }}
      onFocusCapture={active ? undefined : onFocusInactive}
    >
      <motion.div className="exp-panel-body" style={{ y: pan }}>
        <EntryContent entry={entry} />
      </motion.div>
    </motion.div>
  );
}

/**
 * Drives the stage from page scroll. A role taller than its panel pauses `progress`
 * at its midpoint while the page scroll pans the text; the track grows by the same
 * distance. Never make the panels scrollable instead: a nested scroller swallows
 * touch swipes and the page looks frozen.
 */
function useStageScroll() {
  const trackRef = useRef<HTMLDivElement>(null);
  const progress = useMotionValue(0);
  const [pans] = useState(() => entries.map(() => motionValue(0)));
  const layout = useRef({ step: 0, overflow: entries.map(() => 0) });

  useEffect(() => {
    const track = trackRef.current;
    const stage = track?.querySelector<HTMLElement>(".exp-stage");
    if (!track || !stage) return;
    const bodies = [...track.querySelectorAll<HTMLElement>(".exp-panel-body")];

    const update = () => {
      const { step, overflow } = layout.current;
      let rest = Math.max(0, -track.getBoundingClientRect().top);
      overflow.forEach((extra, k) => {
        const pan = Math.min(extra, Math.max(0, rest - (k + 0.5) * step));
        pans[k].set(-pan);
        rest -= pan;
      });
      progress.set(Math.min(1, rest / (STEPS * step)));
    };

    const measure = () => {
      const overflow = bodies.map((body) =>
        Math.max(0, body.offsetHeight - body.parentElement!.clientHeight),
      );
      // "Show less" while panned: give back the lost distance so the role stays put
      const lost = overflow.reduce((sum, extra, k) => sum + Math.max(0, -pans[k].get() - extra), 0);
      layout.current = { step: stage.offsetHeight * STEP_SHARE, overflow };
      track.style.setProperty("--exp-extra", `${overflow.reduce((a, b) => a + b, 0)}px`);
      if (lost > 0) window.scrollBy({ top: -lost, behavior: "instant" });
      update();
    };

    measure(); // before any scroll event: update() divides by the measured step
    const resizeObserver = new ResizeObserver(measure);
    [stage, ...bodies].forEach((el) => resizeObserver.observe(el));
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("scroll", update);
    };
  }, [pans, progress]);

  const scrollToStep = (target: number) => {
    const track = trackRef.current;
    if (!track) return;
    const { step, overflow } = layout.current;
    const panned = overflow.slice(0, target).reduce((a, b) => a + b, 0);
    window.scrollTo({
      top: track.getBoundingClientRect().top + window.scrollY + (target + 0.5) * step + panned,
    });
  };

  return { trackRef, progress, pans, scrollToStep };
}

function ExperienceStage() {
  const { trackRef, progress, pans, scrollToStep } = useStageScroll();
  const [active, setActive] = useState(0);
  useMotionValueEvent(progress, "change", (p) => {
    setActive(Math.min(STEPS - 1, Math.floor(p * STEPS)));
  });
  const markerIndex = useTransform(progress, markerInput, markerOutput);
  // The marker is one step long on the rail's axis, so 100% of itself is one stop.
  const markerPos = useTransform(markerIndex, (i) => `${i * 100}%`);
  const fill = useTransform(markerIndex, (i) => (i + 0.5) / STEPS);
  // Phones lay the rail across the top. Both axes are always set, so a resize
  // across the breakpoint leaves no stale transform on the other one.
  const horizontal = useMediaQuery(STACKED_QUERY);
  const markerStyle = horizontal ? { x: markerPos, y: 0 } : { x: 0, y: markerPos };
  const fillStyle = horizontal ? { scaleX: fill, scaleY: 1 } : { scaleX: 1, scaleY: fill };

  return (
    <div ref={trackRef} className="exp-track" style={{ "--exp-steps": STEPS, "--exp-step-share": STEP_SHARE } as CSSProperties}>
      <div className="exp-stage">
        <div className="exp-rail">
          <ol className="exp-rail-stops">
            {entries.map((entry, i) => (
              <li key={entry.key}>
                <button
                  type="button"
                  className={i === active ? "exp-rail-stop is-active" : "exp-rail-stop"}
                  aria-current={i === active ? "step" : undefined}
                  onClick={() => scrollToStep(i)}
                >
                  <span className="exp-rail-text">{entry.when}</span>
                </button>
              </li>
            ))}
          </ol>
          <motion.span className="exp-rail-fill" style={fillStyle} aria-hidden="true" />
          <motion.span className="exp-rail-marker" style={markerStyle} aria-hidden="true" />
        </div>
        {/* Phones: four dates won't fit across, so only the active one is spelled out */}
        <p className="exp-rail-label" aria-hidden="true">{entries[active].when}</p>
        <div className="exp-panels">
          {entries.map((entry, i) => (
            <StagePanel
              key={entry.key}
              entry={entry}
              index={i}
              progress={progress}
              pan={pans[i]}
              active={i === active}
              onFocusInactive={() => scrollToStep(i)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ExperienceSection() {
  const pinned = useMediaQuery(PINNED_QUERY) && CSS.supports("overflow", "clip");

  return (
    <div className="exp-root">
      <h2 className="section-title section-title-center">Experience</h2>

      {pinned ? <ExperienceStage /> : <ExperienceTimeline />}

      <h3 className="exp-subtitle">Certifications</h3>
      <p className="exp-cert-summary">
        {certificates.length} certificates across {certifications.length} programs.
      </p>
      <ul className="exp-cert-links">
        {credentialPrograms.map((group) => (
          <li key={group.id}>
            <a href={group.credential} target="_blank" rel="noopener noreferrer">
              {group.program.replace(" Professional Certificate", "")}
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>

      <CertificatesRoom />
    </div>
  );
}
