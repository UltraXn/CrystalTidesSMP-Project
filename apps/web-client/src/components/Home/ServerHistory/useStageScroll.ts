import { useEffect, useRef, useState } from 'react';

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

/**
 * Tells which of the stacked stages covers most of the screen (active) and which
 * one was the last to reach the top (settled). Every stage takes
 * the same share of the section height, so its position follows from the scroll.
 */
export function useStageScroll(count: number) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [settledIndex, setSettledIndex] = useState(0);
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return undefined;

    const update = () => {
      const { top, height } = section.getBoundingClientRect();
      if (!height) return;
      const step = height / count;
      setActiveIndex(clamp(Math.floor((window.innerHeight / 2 - top) / step), count - 1));
      setSettledIndex(clamp(Math.floor((1 - top) / step), count - 1));
    };
    const observer = new IntersectionObserver(([entry]) => setIsNear(entry.isIntersecting), {
      rootMargin: '25% 0px',
    });

    update();
    observer.observe(section);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [count]);

  const scrollToStage = (index: number) => {
    const section = sectionRef.current;
    if (!section) return;
    const { top, height } = section.getBoundingClientRect();
    window.scrollTo({
      top: window.scrollY + top + (height / count) * index + 1,
      behavior: 'smooth',
    });
  };

  return { sectionRef, activeIndex, settledIndex, isNear, scrollToStage };
}
