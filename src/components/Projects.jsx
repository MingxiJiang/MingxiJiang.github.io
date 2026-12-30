import { useRef, useState } from "react";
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

function ProjectMedia({ project }) {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const playVideo = () => {
    if (!videoRef.current) return;
    videoRef.current.play().catch(() => setIsPlaying(false));
  };

  const resetVideo = () => {
    if (!videoRef.current) return;
    videoRef.current.pause();
    videoRef.current.currentTime = 0;
    setIsPlaying(false);
  };

  if (project.video) {
    return (
      <div className={`project-video-shell ${isPlaying ? "is-playing" : ""}`}
        onMouseEnter={playVideo} onMouseLeave={resetVideo} onFocus={playVideo} onBlur={resetVideo}>
        <video ref={videoRef} className="project-media" src={project.video} muted loop playsInline
          preload="none" onPlaying={() => setIsPlaying(true)} aria-label={`${project.title} preview`} />
        <img className="project-video-poster" src={project.image} alt={`${project.title} preview`} loading="lazy" decoding="async" />
      </div>
    );
  }

  return <img className="project-media" src={project.image} alt={`${project.title} preview`} loading="lazy" decoding="async" />;
}

function ProjectMediaFrame({ project }) {
  const [ref, visible] = useNearViewport();
  return (
    <div className="project-media-frame" ref={ref}>
      {visible && <ProjectMedia project={project} />}
    </div>
  );
}

function ProjectAction({ project }) {
  const { label, Icon } = actionDetails[project.action];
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
  const Icon = metaIcons[meta] || (/embodied|具身/i.test(meta || "") ? ShieldCheck : null);

  return (
    <span className="project-meta">
      {Icon && <Icon aria-hidden="true" />}
      <span>{meta}</span>
    </span>
  );
}

export function AcademicService() {
  const { service: serviceData } = useSiteConfig();
  const { isZh, zh } = useLanguage();

  if (serviceData?.enabled === false) return null;

  return (
    <section className="service-section" id="service" aria-labelledby="service-heading">
      <h2 className="card-title" id="service-heading">
        {isZh ? (zh.ui.sections.service ?? "学术服务与教学") : "Academic Service & Teaching"}
      </h2>
      <div className="service-grid">
        <div className="service-block service-reviewing">
          <div className="service-kicker">
            <BookOpenCheck aria-hidden="true" />
            <span>{isZh ? "同行评审" : "Peer Reviewing"}</span>
          </div>
          <h3 className="service-role-title">
            {isZh ? serviceData.reviewing.role.zh : serviceData.reviewing.role.en}
          </h3>
          <p className="service-summary">
            {isZh ? serviceData.reviewing.summary.zh : serviceData.reviewing.summary.en}
          </p>
          <ul className="service-venues" aria-label={isZh ? "审稿会议与期刊" : "Peer-reviewed venues"}>
            {serviceData.reviewing.venues.map((venue) => (
              <li className="service-venue-chip" key={venue}>{venue}</li>
            ))}
          </ul>
        </div>
        <div className="service-block service-teaching">
          <div className="service-kicker">
            <GraduationCap aria-hidden="true" />
            <span>{isZh ? "教学服务" : "Teaching"}</span>
          </div>
          <ul className="teaching-list">
            {serviceData.teaching.map((item) => (
              <li className="teaching-item" key={`${item.period}-${item.course}`}>
                <span className="teaching-period">{isZh ? item.periodZh : item.period}</span>
                <div className="teaching-body">
                  <div className="teaching-course">{isZh ? item.courseZh : item.course}</div>
                  <div className="teaching-role">{isZh ? item.roleZh : item.role}</div>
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
  const displayProjects = projects.map((proj, idx) => (isZh && zh.projects?.[idx] ? { ...proj, ...zh.projects[idx], image: proj.image, video: proj.video } : proj));
  const isSingle = displayProjects.length === 1;

  return (
    <section className="card projects-section" id="projects" aria-labelledby="projects-heading">
      <div className="apple-stage">
        <h2 className="card-title" id="projects-heading">{isZh ? zh.ui.sections.projects : "Selected Projects"}</h2>
      </div>

      {isSingle ? (
        <div className="apple-stage">
          {displayProjects.map((project) => (
            <article className="project-card is-single" key={project.title}>
              <div className="project-body">
                <div className="project-submeta">
                  <ProjectMeta meta={project.meta} />
                  {project.note && (
                    <>
                      <span className="project-submeta-dot" aria-hidden="true">·</span>
                      <span className="project-note">{project.note}</span>
                    </>
                  )}
                </div>
                <h3>{project.title}</h3>
                <p className="project-desc">{project.text}</p>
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
              <ProjectMediaFrame project={project} />
            </article>
          ))}
        </div>
      ) : (
        <AppleCarousel
          className="projects-carousel"
          ariaLabel={isZh ? "精选开源项目横向轮播" : "Selected open-source projects carousel"}
        >
          {displayProjects.map((project) => (
            <article className="project-card apple-carousel-slide" key={project.title}>
              <div className="project-body">
                <div className="project-submeta">
                  <ProjectMeta meta={project.meta} />
                  {project.note && (
                    <>
                      <span className="project-submeta-dot" aria-hidden="true">·</span>
                      <span className="project-note">{project.note}</span>
                    </>
                  )}
                </div>
                <h3>{project.title}</h3>
                <p className="project-desc">{project.text}</p>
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
              <ProjectMediaFrame project={project} />
            </article>
          ))}
        </AppleCarousel>
      )}

      <div className="apple-stage">
        <DailyPapers />
      </div>
    </section>
  );
}
