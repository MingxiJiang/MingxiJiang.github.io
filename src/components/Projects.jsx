import { useEffect, useRef, useState } from "react";
import "../css/Projects.css";
import { BookOpenCheck, ChevronRight, Cpu, ExternalLink, GraduationCap, Layers, ScanEye, ShieldCheck, Smartphone } from "lucide-react";
import { BsStars } from "react-icons/bs";
import { FaGithub } from "react-icons/fa";
import { SiHuggingface } from "react-icons/si";
import { TbPhotoSearch } from "react-icons/tb";
import { useSiteConfig } from "../siteConfig";
import DailyPapers from "./DailyPapers";
import AppleCarousel from "./AppleCarousel";
import useNearViewport from "../hooks/useNearViewport";
import useLanguage from "../hooks/useLanguage";

const actionDetails = {
  app: { label: "App", Icon: Smartphone },
  github: { label: "GitHub", Icon: FaGithub },
  demo: { label: "Demo", Icon: SiHuggingface },
};

const metaIcons = {
  "LLM Systems": Cpu,
  "World Models": Layers,
  "Embodied AI": ShieldCheck,
  XR: BsStars,
  "Intelligent Transportation": ScanEye,
  "Object Recommendation": TbPhotoSearch,
  "AI SEARCH": TbPhotoSearch,
};

function safeResetVideo(video) {
  if (!video) return;
  video.pause();
  if (video.readyState > 0) {
    try {
      video.currentTime = 0;
    } catch {
      // Ignore seeking errors when video metadata is unavailable.
    }
  }
}

function ProjectMedia({ project }) {
  const videoRef = useRef(null);
  const wantsPlayRef = useRef(false);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    wantsPlayRef.current = false;
    setIsPlaying(false);
    return () => {
      wantsPlayRef.current = false;
      safeResetVideo(video);
    };
  }, [project.video]);

  const playVideo = () => {
    const video = videoRef.current;
    if (!video) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    wantsPlayRef.current = true;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          if (!wantsPlayRef.current) {
            safeResetVideo(video);
            setIsPlaying(false);
          }
        })
        .catch(() => {
          wantsPlayRef.current = false;
          setIsPlaying(false);
        });
    }
  };

  const resetVideo = () => {
    wantsPlayRef.current = false;
    safeResetVideo(videoRef.current);
    setIsPlaying(false);
  };

  if (project.video) {
    return (
      <div
        className={`project-video-shell ${isPlaying ? "is-playing" : ""}`}
        onMouseEnter={playVideo}
        onMouseLeave={resetVideo}
        onFocus={playVideo}
        onBlur={resetVideo}
      >
        <video
          ref={videoRef}
          className="project-media"
          src={project.video}
          muted
          loop
          playsInline
          preload="none"
          onPlaying={() => {
            if (wantsPlayRef.current) setIsPlaying(true);
            else resetVideo();
          }}
          onPause={() => setIsPlaying(false)}
          onError={() => {
            wantsPlayRef.current = false;
            setIsPlaying(false);
          }}
          aria-label={`${project.title || "Project"} preview`}
        />
        {project.image && (
          <img
            className="project-video-poster"
            src={project.image}
            alt={`${project.title || "Project"} preview`}
            loading="lazy"
            decoding="async"
          />
        )}
      </div>
    );
  }

  if (!project.image) return null;

  return <img className="project-media" src={project.image} alt={`${project.title || "Project"} preview`} loading="lazy" decoding="async" />;
}

function ProjectMediaFrame({ project, revealProps }) {
  const [ref, visible] = useNearViewport();
  return (
    <div className="project-media-frame" ref={ref} {...revealProps}>
      {visible && <ProjectMedia project={project} />}
    </div>
  );
}

function ProjectAction({ project }) {
  const { label, Icon } = actionDetails[project.action] || actionDetails.github;
  const content = (
    <>
      <Icon size={14} aria-hidden="true" />
      <span>{label}</span>
      <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
    </>
  );

  if (!project.link) {
    return <span className="project-link is-disabled" aria-disabled="true">{content}</span>;
  }

  return <a className="project-link" href={project.link} target="_blank" rel="noreferrer">{content}</a>;
}

function ProjectMeta({ meta }) {
  if (!meta) return null;
  const Icon = metaIcons[meta] || (/embodied|具身/i.test(meta) ? ShieldCheck : null);

  return (
    <span className="project-meta">
      {Icon && <Icon aria-hidden="true" />}
      <span>{meta}</span>
    </span>
  );
}

function ProjectCard({ project, isSingle, isZh, zh }) {
  return (
    <article
      className={`project-card${isSingle ? " is-single" : " apple-carousel-slide"}`}
    >
      <div
        className="project-body"
        data-reveal={isSingle ? "" : undefined}
        style={isSingle ? { "--reveal-delay": "45ms" } : undefined}
      >
        {(project.meta || project.note) && (
          <div className="project-submeta">
            <ProjectMeta meta={project.meta} />
            {project.meta && project.note && (
              <span className="project-submeta-dot" aria-hidden="true">·</span>
            )}
            {project.note && <span className="project-note">{project.note}</span>}
          </div>
        )}
        <h3>{project.title}</h3>
        {project.text && <p className="project-desc">{project.text}</p>}
        <div className="project-actions">
          <ProjectAction project={project} />
          {project.homepage && (
            <a className="project-link is-secondary" href={project.homepage} target="_blank" rel="noreferrer">
              <ExternalLink size={14} aria-hidden="true" />
              <span>{isZh ? (zh.ui?.actions?.project ?? "项目主页") : "Project Page"}</span>
              <ChevronRight size={14} strokeWidth={2.2} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
      <ProjectMediaFrame
        project={project}
        revealProps={isSingle ? { "data-reveal": "plate", style: { "--reveal-delay": "115ms" } } : undefined}
      />
    </article>
  );
}

export function AcademicService() {
  const { service: serviceData } = useSiteConfig();
  const { isZh, zh } = useLanguage();
  const isEnabled = Boolean(serviceData && serviceData.enabled !== false);

  if (!isEnabled) return null;

  const reviewing = serviceData.reviewing || {};
  const venues = Array.isArray(reviewing.venues) ? reviewing.venues : [];
  const teaching = Array.isArray(serviceData.teaching) ? serviceData.teaching : [];
  const roleTitle = isZh
    ? (reviewing.role?.zh || reviewing.role?.en || "")
    : (reviewing.role?.en || reviewing.role?.zh || "");
  const summaryText = isZh
    ? (reviewing.summary?.zh || reviewing.summary?.en || "")
    : (reviewing.summary?.en || reviewing.summary?.zh || "");

  return (
    <section
      className="service-section"
      id="service"
      aria-labelledby="service-heading"
      data-reveal=""
    >
      <h2 className="card-title" id="service-heading">
        {isZh ? (zh.ui?.sections?.service ?? "学术服务与教学") : "Academic Service & Teaching"}
      </h2>
      <div className="service-grid">
        <div className="service-block service-reviewing">
          <div className="service-kicker">
            <BookOpenCheck aria-hidden="true" />
            <span>{isZh ? "同行评审" : "Peer Reviewing"}</span>
          </div>
          {roleTitle && <h3 className="service-role-title">{roleTitle}</h3>}
          {summaryText && <p className="service-summary">{summaryText}</p>}
          {venues.length > 0 && (
            <ul className="service-venues" aria-label={isZh ? "审稿会议与期刊" : "Peer-reviewed venues"}>
              {venues.map((venue, index) => (
                <li className="service-venue-chip" key={`${venue}-${index}`}>{venue}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="service-block service-teaching">
          <div className="service-kicker">
            <GraduationCap aria-hidden="true" />
            <span>{isZh ? "教学服务" : "Teaching"}</span>
          </div>
          <ul className="teaching-list">
            {teaching.map((item, index) => (
              <li className="teaching-item" key={`${item.period || ""}-${item.course || ""}-${index}`}>
                <span className="teaching-period">
                  {isZh ? (item.periodZh || item.period) : (item.period || item.periodZh)}
                </span>
                <div className="teaching-body">
                  <div className="teaching-course">
                    {isZh ? (item.courseZh || item.course) : (item.course || item.courseZh)}
                  </div>
                  <div className="teaching-role">
                    {isZh ? (item.roleZh || item.role) : (item.role || item.roleZh)}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export default function Projects() {
  const { projects } = useSiteConfig();
  const { isZh, zh } = useLanguage();
  const projectList = Array.isArray(projects) ? projects : [];
  const displayProjects = projectList.map((proj, idx) => (
    isZh && zh.projects?.[idx]
      ? { ...proj, ...zh.projects[idx], image: proj.image, video: proj.video }
      : proj
  ));
  const isSingle = displayProjects.length === 1;

  return (
    <section className="card projects-section" id="projects" aria-labelledby="projects-heading">
      <div className="apple-stage">
        <h2 className="card-title" id="projects-heading" data-reveal="">
          {isZh ? (zh.ui?.sections?.projects ?? "精选项目") : "Selected Projects"}
        </h2>
      </div>

      {isSingle ? (
        <div className="apple-stage">
          {displayProjects.map((project, index) => (
            <ProjectCard
              key={`${project.title || "project"}-${index}`}
              project={project}
              isSingle
              isZh={isZh}
              zh={zh}
            />
          ))}
        </div>
      ) : (
        <div className="projects-carousel-reveal" data-reveal="plate" style={{ "--reveal-delay": "65ms" }}>
          <AppleCarousel
            className="projects-carousel"
            ariaLabel={isZh ? "精选开源项目横向轮播" : "Selected open-source projects carousel"}
          >
            {displayProjects.map((project, index) => (
              <ProjectCard
                key={`${project.title || "project"}-${index}`}
                project={project}
                isSingle={false}
                isZh={isZh}
                zh={zh}
              />
            ))}
          </AppleCarousel>
        </div>
      )}

      <div className="apple-stage">
        <DailyPapers />
      </div>
    </section>
  );
}
