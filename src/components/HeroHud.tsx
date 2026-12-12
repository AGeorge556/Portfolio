import type { ComponentType } from "react";

type TechBadge = {
  label: string;
  icon: ComponentType<{ className?: string; size?: number }>;
  left: string;
  top: string;
  delay: string;
};

type HeroHudProps = {
  badges: TechBadge[];
  onNavigate: (id: string) => void;
};

export default function HeroHud({ badges, onNavigate }: HeroHudProps) {
  return (
    <div className="hud-layer">
      <div className="badge-orbit">
        {badges.map((badge) => {
          const Icon = badge.icon;
          return (
            <div
              key={badge.label}
              className="tech-badge"
              style={{
                left: badge.left,
                top: badge.top,
                animationDelay: badge.delay,
              }}
            >
              <Icon className="tech-badge-icon" size={14} />
              <span>{badge.label}</span>
            </div>
          );
        })}
      </div>

      <div className="hero-bio">
        <span>Full Stack Developer</span>
        <span>CS Graduate, Cairo, Egypt</span>
        <div className="hero-actions">
          <button type="button" className="hero-btn hero-btn--primary" onClick={() => onNavigate("projects")} data-magnetic>
            View projects
          </button>
          <button type="button" className="hero-btn" onClick={() => onNavigate("contact")} data-magnetic>
            Get in touch
          </button>
        </div>
      </div>
    </div>
  );
}
