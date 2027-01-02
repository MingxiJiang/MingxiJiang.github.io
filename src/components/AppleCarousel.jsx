import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import useLanguage from "../hooks/useLanguage";
import "../css/AppleCarousel.css";

function getScrollBehavior() {
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return "auto";
  }
  return "smooth";
}

export default function AppleCarousel({ children, ariaLabel, className = "" }) {
  const trackRef = useRef(null);
  const dragStateRef = useRef({ active: false, pointerId: null, startX: 0, startScroll: 0, moved: false });
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef(null);
  const stopsRef = useRef([0]);
  const commandedStopRef = useRef(null);
  const { isZh } = useLanguage();

  const [metrics, setMetrics] = useState({
    stops: [0],
    activeStop: 0,
    canPrev: false,
    canNext: false,
  });

  const measure = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;

    const maxScroll = Math.max(0, Math.round(track.scrollWidth - track.clientWidth));
    const padLeft = parseFloat(window.getComputedStyle(track).paddingLeft) || 0;
    const slides = Array.from(track.querySelectorAll(":scope > .apple-carousel-slide"));

    const stops = [0];
    if (maxScroll > 24 && slides.length > 1) {
      for (let i = 1; i < slides.length; i += 1) {
        const raw = Math.round(slides[i].offsetLeft - padLeft);
        const clamped = Math.min(maxScroll, Math.max(0, raw));
        if (clamped - stops[stops.length - 1] >= 48) {
          stops.push(clamped);
        }
      }
      const last = stops[stops.length - 1];
      if (maxScroll - last >= 24) {
        stops.push(maxScroll);
      } else if (stops.length > 1) {
        stops[stops.length - 1] = maxScroll;
      } else {
        stops.push(maxScroll);
      }
    }

    const current = track.scrollLeft;
    let activeStop = 0;
    let minDiff = Infinity;
    for (let i = 0; i < stops.length; i += 1) {
      const diff = Math.abs(stops[i] - current);
      if (diff < minDiff) {
        minDiff = diff;
        activeStop = i;
      }
    }

    const canPrev = current > 8;
    const canNext = current < maxScroll - 8;
    stopsRef.current = stops;

    setMetrics((prev) => {
      const sameStops = prev.stops.length === stops.length
        && prev.stops.every((val, idx) => Math.abs(val - stops[idx]) <= 2);
      if (
        sameStops
        && prev.activeStop === activeStop
        && prev.canPrev === canPrev
        && prev.canNext === canNext
      ) {
        return prev;
      }
      return { stops, activeStop, canPrev, canNext };
    });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;

    let frameId = window.requestAnimationFrame(measure);
    const scheduleMeasure = () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      frameId = window.requestAnimationFrame(() => {
        frameId = null;
        measure();
      });
    };

    track.addEventListener("scroll", scheduleMeasure, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });

    let resizeObserver;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(scheduleMeasure);
      resizeObserver.observe(track);
      const slides = track.querySelectorAll(":scope > .apple-carousel-slide");
      slides.forEach((slide) => resizeObserver.observe(slide));
    }

    return () => {
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      track.removeEventListener("scroll", scheduleMeasure);
      window.removeEventListener("resize", scheduleMeasure);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [measure, children]);

  const scrollToStop = useCallback((index) => {
    const track = trackRef.current;
    const stops = stopsRef.current;
    if (!track || stops.length === 0) return;
    const clampedIndex = Math.max(0, Math.min(stops.length - 1, index));
    commandedStopRef.current = { index: clampedIndex, at: Date.now() };
    const targetLeft = stops[clampedIndex];
    track.scrollTo({ left: targetLeft, behavior: getScrollBehavior() });
  }, []);

  const handleStep = useCallback((delta) => {
    const stops = stopsRef.current;
    if (stops.length <= 1) return;
    const commanded = commandedStopRef.current;
    const baseIndex = commanded && Date.now() - commanded.at < 500
      ? commanded.index
      : metrics.activeStop;
    const nextIndex = Math.max(0, Math.min(stops.length - 1, baseIndex + delta));
    scrollToStop(nextIndex);
  }, [metrics.activeStop, scrollToStop]);

  const endDrag = useCallback((event, { snap = true } = {}) => {
    const drag = dragStateRef.current;
    const track = trackRef.current;
    if (!drag.active) {
      if (track) track.classList.remove("is-dragging");
      return;
    }

    const pointerId = event?.pointerId ?? drag.pointerId;
    const wasMoved = drag.moved;
    dragStateRef.current = { active: false, pointerId: null, startX: 0, startScroll: 0, moved: false };

    if (track) {
      track.classList.remove("is-dragging");
      if (pointerId !== null && pointerId !== undefined) {
        try {
          if (!track.hasPointerCapture || track.hasPointerCapture(pointerId)) {
            track.releasePointerCapture(pointerId);
          }
        } catch {
          // Ignore if capture was already released.
        }
      }
    }

    if (wasMoved) {
      suppressClickRef.current = true;
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
      }
      suppressTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false;
        suppressTimerRef.current = null;
      }, 60);

      if (snap && track) {
        const stops = stopsRef.current;
        if (stops.length > 1) {
          const current = track.scrollLeft;
          let nearestStop = stops[0];
          let minDiff = Math.abs(stops[0] - current);
          for (let i = 1; i < stops.length; i += 1) {
            const diff = Math.abs(stops[i] - current);
            if (diff < minDiff) {
              minDiff = diff;
              nearestStop = stops[i];
            }
          }
          if (minDiff > 1) {
            track.scrollTo({ left: nearestStop, behavior: getScrollBehavior() });
          }
        }
      }
    }
  }, []);

  useEffect(() => {
    const handleWindowBlur = () => endDrag(null, { snap: true });
    const handleWindowPointerEnd = (event) => {
      if (dragStateRef.current.active && event.pointerId === dragStateRef.current.pointerId) {
        endDrag(event, { snap: true });
      }
    };

    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("pointerup", handleWindowPointerEnd);
    window.addEventListener("pointercancel", handleWindowPointerEnd);

    return () => {
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("pointerup", handleWindowPointerEnd);
      window.removeEventListener("pointercancel", handleWindowPointerEnd);
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
        suppressTimerRef.current = null;
      }
      endDrag(null, { snap: false });
    };
  }, [endDrag]);

  const handlePointerDown = (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const track = trackRef.current;
    if (!track || stopsRef.current.length <= 1) return;
    commandedStopRef.current = null;
    dragStateRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: track.scrollLeft,
      moved: false,
    };
    suppressClickRef.current = false;
  };

  const handlePointerMove = (event) => {
    const drag = dragStateRef.current;
    const track = trackRef.current;
    if (!drag.active || !track || event.pointerId !== drag.pointerId) return;
    if ((event.buttons & 1) === 0) {
      endDrag(event);
      return;
    }
    const dx = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) > 6) {
      drag.moved = true;
      track.classList.add("is-dragging");
      try {
        track.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if capture cannot be acquired.
      }
    }
    if (drag.moved) {
      track.scrollLeft = drag.startScroll - dx;
    }
  };

  const handleWheel = () => {
    commandedStopRef.current = null;
  };

  const handleClickCapture = (event) => {
    if (suppressClickRef.current) {
      event.preventDefault();
      event.stopPropagation();
      suppressClickRef.current = false;
    }
  };

  const handleKeyDown = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || stopsRef.current.length <= 1) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      handleStep(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      handleStep(-1);
    }
  };

  const handleDotsKeyDown = (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || stopsRef.current.length <= 1) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      handleStep(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      handleStep(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      scrollToStop(0);
    } else if (event.key === "End") {
      event.preventDefault();
      scrollToStop(stopsRef.current.length - 1);
    }
  };

  const showControls = metrics.stops.length > 1;
  const prevLabel = isZh ? "上一组卡片" : "Previous";
  const nextLabel = isZh ? "下一组卡片" : "Next";

  return (
    <div
      className={`apple-carousel${className ? ` ${className}` : ""}`}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
    >
      <div
        ref={trackRef}
        className={`apple-carousel-track${showControls ? " is-scrollable" : ""}`}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onClickCapture={handleClickCapture}
      >
        {children}
      </div>

      {showControls && (
        <div className="apple-stage apple-carousel-footer">
          <div className="apple-carousel-spacer" aria-hidden="true" />
          <div
            className="apple-carousel-dots"
            role="tablist"
            aria-label={isZh ? "轮播分页" : "Carousel pagination"}
            onKeyDown={handleDotsKeyDown}
          >
            {metrics.stops.map((_, idx) => {
              const isActive = idx === metrics.activeStop;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={isZh ? `第 ${idx + 1} 组` : `Slide group ${idx + 1}`}
                  className={`apple-carousel-dot${isActive ? " is-active" : ""}`}
                  onClick={() => scrollToStop(idx)}
                />
              );
            })}
          </div>
          <div className="apple-carousel-paddles">
            <button
              type="button"
              className="apple-carousel-paddle"
              onClick={() => handleStep(-1)}
              disabled={!metrics.canPrev}
              aria-label={prevLabel}
              title={prevLabel}
            >
              <ChevronLeft size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="apple-carousel-paddle"
              onClick={() => handleStep(1)}
              disabled={!metrics.canNext}
              aria-label={nextLabel}
              title={nextLabel}
            >
              <ChevronRight size={18} strokeWidth={2.2} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
