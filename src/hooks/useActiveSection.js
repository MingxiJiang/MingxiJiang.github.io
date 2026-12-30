import { useEffect, useState } from "react";

export default function useActiveSection(activeView, sectionIds) {
  const [activeId, setActiveId] = useState("about");

  useEffect(() => {
    if (activeView !== "academic") return undefined;

    const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
    const intersecting = new Set();

    const syncActiveSection = () => {
      if (window.scrollY < 140) {
        setActiveId("about");
        return;
      }
      const atBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 24;
      if (atBottom && sections.length > 0) {
        setActiveId(sections[sections.length - 1].id);
        return;
      }
      const visible = sections.filter((el) => intersecting.has(el.id));
      if (visible.length > 0) {
        const specific = visible.filter(
          (el) => !visible.some((other) => other !== el && el.contains(other)),
        );
        setActiveId(specific[0].id);
      } else if (sections.length > 0) {
        const passed = sections.filter((el) => el.getBoundingClientRect().top <= 140);
        if (passed.length > 0) {
          setActiveId(passed[passed.length - 1].id);
        }
      }
    };

    syncActiveSection();
    window.addEventListener("scroll", syncActiveSection, { passive: true });

    let observer;
    if (typeof IntersectionObserver !== "undefined" && sections.length > 0) {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) intersecting.add(entry.target.id);
            else intersecting.delete(entry.target.id);
          });
          syncActiveSection();
        },
        { rootMargin: "-64px 0px -58% 0px", threshold: 0 },
      );
      sections.forEach((section) => observer.observe(section));
    }

    return () => {
      window.removeEventListener("scroll", syncActiveSection);
      if (observer) observer.disconnect();
    };
  }, [activeView, sectionIds]);

  return [activeId, setActiveId];
}
