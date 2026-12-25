import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { LANDING_SECTIONS, isLandingPath } from '../config/landingSections';

/** Path to mark as current: on the landing, the section in the middle of the screen. */
export function useActivePath(): string {
  const { pathname } = useLocation();
  const onLanding = isLandingPath(pathname);
  const [section, setSection] = useState<string | null>(null);

  useEffect(() => {
    if (!onLanding) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          setSection((current) => {
            if (isIntersecting) return target.id;
            return current === target.id ? null : current;
          });
        }
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    for (const id of LANDING_SECTIONS) {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [onLanding]);

  if (!onLanding) return pathname;
  return section ? `/${section}` : '/';
}
