import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ExternalLink, X } from "lucide-react";
import { certifications, education, experience } from "../data";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useRoleSnap } from "../hooks/useRoleSnap";
import { useScrollLock } from "../hooks/useScrollLock";
import CertificatesRoom from "./certificates/CertificatesRoom";
import { certificates } from "./certificates/roomData";

const VISIBLE_HIGHLIGHTS = 3;

/**
 * Where the one-role-per-scroll stage runs: wide windows, and phones held upright.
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

function TechChips({ technologies }: { technologies: string[] }) {
  if (technologies.length === 0) return null;
  return (
    <ul className="exp-tech tech-chips">
      {technologies.map((tech) => (
        <li key={tech} className="tech-chip-compact">{tech}</li>
      ))}
    </ul>
  );
}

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
      <TechChips technologies={entry.technologies} />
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

/** The full text of one role, over the page. */
function RoleDialog({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useScrollLock(true);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog
      ref={ref}
      className="role-dialog"
      aria-labelledby="role-dialog-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close(); // a click on the backdrop
      }}
    >
      <div className="role-dialog-body">
        <button type="button" className="role-dialog-close" onClick={() => ref.current?.close()} aria-label="Close">
          <X size={20} aria-hidden="true" />
        </button>
        <p className="exp-when">{entry.when}</p>
        <h3 id="role-dialog-title" className="exp-company">{entry.heading}</h3>
        <p className="exp-role">{entry.role}</p>
        <ul className="exp-highlights">
          {entry.highlights.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <TechChips technologies={entry.technologies} />
      </div>
    </dialog>
  );
}

/** One role, always fitted to the screen: highlights without room are left to the dialog. */
function StagePanel({ entry, active, onReadMore }: { entry: Entry; active: boolean; onReadMore: () => void }) {
  return (
    <div className={active ? "exp-panel is-active" : "exp-panel"} inert={!active}>
      <h3 className="exp-company">{entry.heading}</h3>
      <p className="exp-role">{entry.role}</p>
      <ul className="exp-highlights">
        {entry.highlights.slice(0, VISIBLE_HIGHLIGHTS).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <TechChips technologies={entry.technologies} />
      {entry.highlights.length > 1 && (
        <button type="button" className="exp-read-more" onClick={onReadMore}>
          Read more<span className="sr-only"> about {entry.heading}</span>
        </button>
      )}
    </div>
  );
}

function ExperienceStage() {
  const { trackRef, stageRef, active, goTo } = useRoleSnap(STEPS);
  const [opened, setOpened] = useState<Entry | null>(null);

  return (
    <>
      <div
        ref={trackRef}
        className="exp-track"
        style={{ "--exp-steps": STEPS, "--exp-active": active } as CSSProperties}
      >
        {entries.map((entry, i) => (
          <span key={entry.key} className="exp-snap" style={{ "--i": i } as CSSProperties} aria-hidden="true" />
        ))}
        <div ref={stageRef} className="exp-stage">
          <h2 className="section-title section-title-center">Experience</h2>
          <div className="exp-rail">
            <ol className="exp-rail-stops">
              {entries.map((entry, i) => (
                <li key={entry.key}>
                  <button
                    type="button"
                    className={i === active ? "exp-rail-stop is-active" : "exp-rail-stop"}
                    aria-current={i === active ? "step" : undefined}
                    onClick={() => goTo(i)}
                  >
                    <span className="exp-rail-text">{entry.when}</span>
                  </button>
                </li>
              ))}
            </ol>
            <span className="exp-rail-fill" aria-hidden="true" />
            <span className="exp-rail-marker" aria-hidden="true" />
          </div>
          {/* Phones: four dates won't fit across, so only the active one is spelled out */}
          <p className="exp-rail-label" aria-hidden="true">{entries[active].when}</p>
          <div className="exp-panels">
            {entries.map((entry, i) => (
              <StagePanel key={entry.key} entry={entry} active={i === active} onReadMore={() => setOpened(entry)} />
            ))}
          </div>
        </div>
      </div>
      {opened && <RoleDialog entry={opened} onClose={() => setOpened(null)} />}
    </>
  );
}

export default function ExperienceSection() {
  const pinned = useMediaQuery(PINNED_QUERY) && CSS.supports("overflow", "clip");

  return (
    <div className="exp-root">
      {pinned ? (
        <ExperienceStage />
      ) : (
        <>
          <h2 className="section-title section-title-center exp-static-title">Experience</h2>
          <ExperienceTimeline />
        </>
      )}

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
