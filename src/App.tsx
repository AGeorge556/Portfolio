import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ArrowUp,
  BriefcaseBusiness,
  FolderOpen,
  Layers,
  Mail,
  UserRound,
  Code2,
  FileCode,
  Globe,
  Terminal,
  Wind,
  Smartphone,
  Database,
  Server,
} from "lucide-react";
import { projects } from "./data";
import CursorLens from "./components/CursorLens";
import SectionBlock from "./components/SectionBlock";
import LoadingScreen from "./components/LoadingScreen";
import SiteHeader from "./components/SiteHeader";
import HeroHud from "./components/HeroHud";
import ProjectCard from "./components/ProjectCard";
import PointerFx from "./components/PointerFx";

function useNearViewport(rootMargin = "400px") {
  const ref = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsNear(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);
  return { ref, isNear };
}

/**
 * Smooth-scrolls to a section and corrects the landing: sections on the way mount and
 * take their real height while the page is moving past them.
 */
let cancelScroll = () => {};
function scrollToElement(el: HTMLElement) {
  cancelScroll();
  el.scrollIntoView({ behavior: "smooth" });
  let lastY = -1;
  let corrections = 0;
  const timer = window.setInterval(() => {
    const moving = window.scrollY !== lastY;
    lastY = window.scrollY;
    if (moving) return;
    const atPageEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (atPageEnd || Math.abs(el.getBoundingClientRect().top) < 2 || corrections++ === 5) cancelScroll();
    else el.scrollIntoView({ behavior: "smooth" });
  }, 150);
  // The visitor's own scroll always wins
  const userEvents = ["wheel", "touchstart", "keydown"] as const;
  cancelScroll = () => {
    window.clearInterval(timer);
    userEvents.forEach((type) => window.removeEventListener(type, cancelScroll));
    cancelScroll = () => {};
  };
  userEvents.forEach((type) => window.addEventListener(type, cancelScroll, { passive: true }));
}

const FloatingSkillsCloud = React.lazy(
  () => import("./components/FloatingSkillsCloud"),
);
const ExperienceSection = React.lazy(
  () => import("./components/ExperienceSection"),
);
const ContactSection = React.lazy(
  () => import("./components/ContactSection"),
);

const navLinks = [
  { label: "About", id: "about", icon: UserRound },
  { label: "Skills", id: "skills", icon: Layers },
  { label: "Projects", id: "projects", icon: FolderOpen },
  { label: "Experience", id: "experience", icon: BriefcaseBusiness },
  { label: "Contact", id: "contact", icon: Mail },
];

const techBadges = [
  { label: "React", icon: Code2, left: "5%", top: "68%", delay: "0s" },
  { label: "TypeScript", icon: FileCode, left: "12%", top: "42%", delay: "0.4s" },
  { label: "Next.js", icon: Globe, left: "26%", top: "22%", delay: "0.8s" },
  { label: "JavaScript", icon: Terminal, left: "44%", top: "12%", delay: "1.2s" },
  { label: "Tailwind", icon: Wind, left: "62%", top: "14%", delay: "1.6s" },
  { label: "Flutter", icon: Smartphone, left: "78%", top: "28%", delay: "2s" },
  { label: "Supabase", icon: Database, left: "90%", top: "48%", delay: "2.4s" },
  { label: "Node.js", icon: Server, left: "94%", top: "72%", delay: "2.8s" },
];

const sectionBlobs = {
  about: {
    dark: { backgroundColor: "#0e0f12", blobColor: "#b0e0e6" },
    light: { backgroundColor: "#eef8fa", blobColor: "#7fbfc9" },
    blobCount: 9,
    mobileCount: 4,
    blobSize: 300,
    blobComplexity: 180,
    blobSpeed: 0.6,
    strokeOpacity: { dark: 0.18, light: 0.3 },
  },
  skills: {
    dark: { backgroundColor: "#0c1013", blobColor: "#b0e0e6" },
    light: { backgroundColor: "#e9f5f7", blobColor: "#7fbfc9" },
    blobCount: 11,
    mobileCount: 4,
    blobSize: 260,
    blobComplexity: 140,
    blobSpeed: 0.8,
    strokeOpacity: { dark: 0.15, light: 0.25 },
  },
  projects: {
    dark: { backgroundColor: "#101216", blobColor: "#dc343b" },
    light: { backgroundColor: "#f1f9fa", blobColor: "#e58a8e" },
    blobCount: 10,
    mobileCount: 4,
    blobSize: 320,
    blobComplexity: 200,
    blobSpeed: 0.5,
    strokeOpacity: { dark: 0.16, light: 0.28 },
  },
  experience: {
    dark: { backgroundColor: "#0b0d10", blobColor: "#b0e0e6" },
    light: { backgroundColor: "#e9f5f7", blobColor: "#7fbfc9" },
    // No moving outlines: they slid behind the pinned stage
    blobCount: 0,
    mobileCount: 0,
    blobSize: 340,
    blobComplexity: 160,
    blobSpeed: 0.65,
    strokeOpacity: { dark: 0.2, light: 0.3 },
  },
  contact: {
    dark: { backgroundColor: "#0e1114", blobColor: "#dc343b" },
    light: { backgroundColor: "#eef8fa", blobColor: "#e58a8e" },
    blobCount: 9,
    mobileCount: 4,
    blobSize: 290,
    blobComplexity: 150,
    blobSpeed: 0.55,
    strokeOpacity: { dark: 0.18, light: 0.28 },
  },
} as const;

function SectionReveal({
  children,
  delay = 0,
}: {
  children: React.ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      className="section-reveal"
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-100px" }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay }}
    >
      {children}
    </motion.div>
  );
}

function SkillsCloudDeferred() {
  const { ref, isNear } = useNearViewport("400px");
  return (
    <div ref={ref} className="skills-canvas-container">
      {isNear ? (
        <React.Suspense fallback={<div className="section-loading-fallback">Loading 3D Engine...</div>}>
          <FloatingSkillsCloud />
        </React.Suspense>
      ) : (
        <div className="section-loading-fallback" />
      )}
    </div>
  );
}

function ExperienceSectionDeferred() {
  const { ref, isNear } = useNearViewport("300px");
  return (
    <div ref={ref} className="experience-mount">
      {isNear ? (
        <React.Suspense fallback={<div className="section-loading-fallback padded">Loading Experience...</div>}>
          <ExperienceSection />
        </React.Suspense>
      ) : (
        <div className="section-loading-fallback padded" style={{ minHeight: "340px" }} />
      )}
    </div>
  );
}

function ContactSectionDeferred() {
  const { ref, isNear } = useNearViewport("300px");
  return (
    <div ref={ref}>
      {isNear ? (
        <React.Suspense fallback={<div className="section-loading-fallback padded">Loading Contact...</div>}>
          <ContactSection />
        </React.Suspense>
      ) : (
        <div className="section-loading-fallback padded" style={{ minHeight: "480px" }} />
      )}
    </div>
  );
}

function AppContent({
  isDarkMode,
  toggleDarkMode,
}: {
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}) {
  const [activeSection, setActiveSection] = useState("hero");
  const [heroParked, setHeroParked] = useState(false);
  const heroSentinelRef = useRef<HTMLDivElement | null>(null);
  const aboutRef = useRef<HTMLElement | null>(null);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 768px)").matches
  );

  useEffect(() => {
    const mql = window.matchMedia("(max-width: 768px)");
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, []);

  const { scrollYProgress: heroToAboutProgress } = useScroll({
    target: aboutRef,
    offset: ["start end", "start start"],
  });

  const aboutContentOpacity = useTransform(
    heroToAboutProgress,
    [0, 0.45, 1],
    [0.2, 0.65, 1],
  );

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveSection(entry.target.id);
        });
      },
      // Active = the section crossing the viewport's centre line; a visible-share
      // threshold can never be met by a section several viewports tall.
      { rootMargin: "-50% 0px -50% 0px", threshold: 0 },
    );
    ["hero", ...navLinks.map((link) => link.id)].forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    // Park the hero (and its filter chains) once it is fully scrolled past.
    // A 1px sentinel marks the end of the hero's flow box; once it leaves the
    // viewport, the whole hero has been scrolled past.
    const heroObserver = new IntersectionObserver(
      ([entry]) => setHeroParked(!entry.isIntersecting),
      { threshold: 0 },
    );
    if (heroSentinelRef.current) heroObserver.observe(heroSentinelRef.current);

    return () => {
      observer.disconnect();
      heroObserver.disconnect();
    };
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) scrollToElement(el);
  };

  // Section blob configs — mobile uses fewer, smaller, simpler blobs for performance
  const blobConfigs = useMemo(() => {
    const sizeMult = isMobile ? 0.65 : 1;
    const complexMult = isMobile ? 0.45 : 1;
    return Object.fromEntries(
      Object.entries(sectionBlobs).map(([key, cfg]) => [
        key,
        {
          backgroundColor: isDarkMode ? cfg.dark.backgroundColor : cfg.light.backgroundColor,
          blobColor: isDarkMode ? cfg.dark.blobColor : cfg.light.blobColor,
          blobCount: isMobile ? cfg.mobileCount : cfg.blobCount,
          blobSize: Math.round(cfg.blobSize * sizeMult),
          blobComplexity: Math.round(cfg.blobComplexity * complexMult),
          blobSpeed: cfg.blobSpeed,
          strokeOpacity: isDarkMode ? cfg.strokeOpacity.dark : cfg.strokeOpacity.light,
        },
      ]),
    ) as Record<keyof typeof sectionBlobs, {
      backgroundColor: string;
      blobColor: string;
      blobCount: number;
      blobSize: number;
      blobComplexity: number;
      blobSpeed: number;
      strokeOpacity: number;
    }>;
  }, [isMobile, isDarkMode]);

  return (
    <div className="page-root">
      <SiteHeader
        isDarkMode={isDarkMode}
        activeSection={activeSection}
        navLinks={navLinks}
        onToggleDarkMode={toggleDarkMode}
        onNavigate={scrollToSection}
      />
      <PointerFx />
      {/* Outside every section: their content-visibility would trap a fixed element */}
      <button
        type="button"
        className={heroParked ? "back-to-top is-visible" : "back-to-top"}
        onClick={() => window.scrollTo({ top: 0 })}
        aria-label="Back to top"
        data-magnetic
      >
        <ArrowUp size={20} aria-hidden="true" />
      </button>

      {/* Hero */}
      <section
        id="hero"
        className={heroParked ? "hero-section hero-parked" : "hero-section"}
      >
        <HeroHud badges={techBadges} onNavigate={scrollToSection} />
        <CursorLens
          baseImage="/assets/hero-top.webp"
          revealImage="/assets/hero-reveal.webp"
          imageHeight={0.78}
          backgroundColor={isDarkMode ? "#0e0f12" : "#f4fbfc"}
          blobOutlineColor={isDarkMode ? "#3a7d88" : "#7fbfc9"}
          parallaxStrength={8}
          showBackground={true}
          bgBlobCount={isMobile ? 5 : 11}
          bgBlobSize={isMobile ? 200 : 300}
          bgBlobComplexity={isMobile ? 90 : 200}
          bgBlobSpeed={0.8}
          blobStrokeWidth={1.5}
          blobSize={230}
          shapeComplexity={0.8}
          roughness={40}
          speed={600}
          viscosity={4}
        />
      </section>
      <div ref={heroSentinelRef} style={{ height: "1px", marginBottom: "-1px" }} />

      {/* About */}
      <SectionBlock
        id="about"
        className="about-section"
        sectionRef={aboutRef}
        blob={blobConfigs.about}
      >
        <SectionReveal>
          <motion.div
            className="about-layout"
            style={{ opacity: aboutContentOpacity }}
          >
            <div className="about-photo-wrap">
              <picture>
                <source srcSet="/assets/profile.webp" type="image/webp" />
                <img
                  src="/assets/profile.jpg"
                  alt="Andrew George"
                  className="about-photo"
                  loading="lazy"
                  width="400"
                  height="533"
                />
              </picture>
            </div>

            <div className="about-copy">
              <h2 className="about-heading">About Me</h2>
              <p>
                I'm Andrew George, a full-stack developer based in Cairo, Egypt,
                with a BSc in Computer Science from Nile University. I design and
                build complete products end to end: the database schema, access
                control, server logic and the React or Next.js front end.
              </p>
              <p>
                I work mainly in TypeScript with PostgreSQL and Supabase, building
                secure, installable web apps with row-level security, audit
                trails, offline support and bilingual English/Arabic interfaces.
                At Streams Of Living Water I architected and built the
                cross-platform ERP system (web, mobile and desktop) that unifies
                the organization's core operations.
              </p>
              <blockquote className="about-quote">
                I deliver in small, reviewed increments backed by automated
                tests, so every release can be seen working before the next one
                begins.
              </blockquote>
            </div>
          </motion.div>
        </SectionReveal>
      </SectionBlock>

      {/* Skills */}
      <SectionBlock id="skills" blob={blobConfigs.skills}>
        <SectionReveal>
          <div className="skills-layout">
            <div className="skills-copy">
              <h2 className="section-title skills-title">Skills</h2>
              <p className="skills-description">
                The languages, frameworks and tools I use across front-end,
                back-end and mobile development, testing and deployment.
              </p>
            </div>

            <SkillsCloudDeferred />
          </div>
        </SectionReveal>
      </SectionBlock>

      {/* Projects */}
      <SectionBlock
        id="projects"
        className="projects-section"
        blob={blobConfigs.projects}
      >
        <div className="projects-shell">
          <SectionReveal>
            <h2 className="section-title section-title-center">Projects</h2>
            <div className="projects-grid">
              {projects.map((project, i) => (
                <ProjectCard key={project.title} project={project} index={i} />
              ))}
            </div>
          </SectionReveal>
        </div>
      </SectionBlock>

      {/* Experience */}
      <SectionBlock
        id="experience"
        className="experience-section"
        blob={blobConfigs.experience}
      >
        <ExperienceSectionDeferred />
      </SectionBlock>

      {/* Contact */}
      <SectionBlock
        id="contact"
        className="contact-section"
        blob={blobConfigs.contact}
      >
        <SectionReveal>
          <ContactSectionDeferred />
        </SectionReveal>
      </SectionBlock>

      {/* Footer */}
      <footer className="site-footer">
        <div className="footer-content">
          <div className="footer-brand">Andrew George</div>
          <p className="footer-text">
            &copy; {new Date().getFullYear()} &mdash; Built with React,
            TypeScript & Three.js
          </p>
        </div>
      </footer>
    </div>
  );
}

function App() {
  const [loaded, setLoaded] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("darkMode");
      if (saved !== null) return saved === "true";
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return true;
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("darkMode", String(isDarkMode));
  }, [isDarkMode]);

  const toggleDarkMode = useCallback(() => {
    setIsDarkMode((prev) => !prev);
  }, []);

  const onDone = useCallback(() => {
    setLoaded(true);
    requestAnimationFrame(() => {
      window.dispatchEvent(new CustomEvent("cursor-prime"));
    });
  }, []);

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: loaded ? 1 : 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <AppContent isDarkMode={isDarkMode} toggleDarkMode={toggleDarkMode} />
      </motion.div>

      <AnimatePresence>
        {!loaded && <LoadingScreen key="loader" onDone={onDone} />}
      </AnimatePresence>
    </>
  );
}

export default App;
