import { isSectionVisible, useSiteConfig } from "../siteConfig";
import { Landmark, Trophy } from "lucide-react";
import "../css/AcademicBackground.css";
import useLanguage from "../hooks/useLanguage";

export default function AcademicBackground() {
  const { education, awards } = useSiteConfig();
  const { isZh, zh } = useLanguage();
  const showEducation = isSectionVisible(education);
  const showAwards = isSectionVisible(awards);

  if (!showEducation && !showAwards) return null;

  const eduItems = education.items.map((item, idx) => (isZh && zh.education?.[idx] ? { ...item, ...zh.education[idx] } : item));
  const awardItems = awards.items.map((item, idx) => (isZh && zh.awards?.[idx] ? { ...item, ...zh.awards[idx] } : item));

  return (
    <div className={`credentials-bento-grid${showEducation && showAwards ? " is-pair" : ""}`}>
      {showEducation && (
        <section className="academic-section" id="education" aria-labelledby="education-heading">
          <h2 className="card-title" id="education-heading">{isZh ? zh.ui.sections.education : "Education"}</h2>
          <ul className="academic-list education-path">
            {eduItems.map((item, index) => (
              <li className="academic-item" key={`${item.institution}-${index}`}>
                <span className="school-emblem" aria-hidden="true"><Landmark /></span>
                <div className="academic-details">
                  <div className="academic-item-heading"><h3>{item.institution}</h3></div>
                  <div className="education-meta">
                    {item.degree && <span className="education-degree">{item.degree}</span>}
                    {item.period && <span className="education-period">{item.period}</span>}
                  </div>
                  {item.field && <p className="academic-subtitle">{item.field}</p>}
                  {item.description && <p className="academic-description">{item.description}</p>}
                </div>
                {item.location && <span className="academic-location">{item.location}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {showAwards && (
        <section className="academic-section" id="awards" aria-labelledby="awards-heading">
          <h2 className="card-title" id="awards-heading">{isZh ? zh.ui.sections.awards : "Selected Awards"}</h2>
          <ul className="academic-list awards-list">
            {awardItems.map((item, index) => (
              <li className="academic-item" key={`${item.title}-${index}`}>
                <span className="honor-emblem" aria-hidden="true"><Trophy /></span>
                <div className="academic-details">
                  <div className="academic-item-heading"><h3>{item.title}</h3></div>
                  {item.organization && <p className="academic-subtitle">{item.organization}</p>}
                  {item.description && <p className="academic-description">{item.description}</p>}
                </div>
                {item.year && <span className="award-year">{item.year}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
