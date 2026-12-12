import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Download, Moon, Sun, type LucideIcon } from "lucide-react";

type NavLink = { label: string; id: string; icon: LucideIcon };

type SiteHeaderProps = {
  isDarkMode: boolean;
  activeSection: string;
  navLinks: NavLink[];
  onToggleDarkMode: () => void;
  onNavigate: (id: string) => void;
};

/** Past this many px of scroll the header gets its frosted bar. */
const SCROLLED_AT = 40;

function useScrolledPast(px: number) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const update = () => setPast(window.scrollY > px);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [px]);
  return past;
}

/** Brand, section links and actions. Below 1024px the links float in a bar at the bottom (CSS). */
export default function SiteHeader({
  isDarkMode,
  activeSection,
  navLinks,
  onToggleDarkMode,
  onNavigate,
}: SiteHeaderProps) {
  const scrolled = useScrolledPast(SCROLLED_AT);
  const navigate = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    onNavigate(id);
  };
  return (
    <>
      <motion.header
        className={scrolled ? "site-header is-scrolled" : "site-header"}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1, duration: 0.8, ease: "easeOut" }}
      >
        <h1 className="brand-wrap">
          <a href="#hero" onClick={navigate("hero")}>
            <span className="brand-first">Andrew</span>{" "}
            <span className="brand-last">George</span>
          </a>
        </h1>

        <div className="header-actions">
          <button type="button" className="theme-toggle-btn" onClick={onToggleDarkMode} aria-label="Toggle dark mode">
            {isDarkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <a
            href="/assets/Andrew_George_Resume.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="resume-btn"
            aria-label="Resume (PDF)"
            data-magnetic
          >
            <Download size={18} aria-hidden="true" />
            Resume
          </a>
        </div>
      </motion.header>

      {/* A sibling of the header, so the header's stacking context can't trap the bottom bar */}
      <nav className="site-nav" aria-label="Sections">
        <ul>
          {navLinks.map(({ label, id, icon: Icon }) => (
            <li key={id}>
              <a href={`#${id}`} aria-current={activeSection === id ? "true" : undefined} onClick={navigate(id)}>
                <Icon size={20} aria-hidden="true" />
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
