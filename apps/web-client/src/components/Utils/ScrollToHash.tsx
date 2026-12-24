import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { getLandingSection } from '../../config/landingSections';

/** The page counts as loaded after this long without changing height. */
const SETTLE_MS = 4000;
const USER_SCROLL_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * Scrolls to a section and follows it while the lazy sections above load and
 * push it down. Stops as soon as the visitor scrolls. Returns the cleanup.
 */
function scrollToSection(element: HTMLElement): () => void {
  const scroll = () => element.scrollIntoView({ behavior: 'smooth' });
  const observer = new ResizeObserver(() => {
    scroll();
    clearTimeout(stopTimer);
    stopTimer = setTimeout(stop, SETTLE_MS);
  });

  const stop = () => {
    clearTimeout(startTimer);
    clearTimeout(stopTimer);
    observer.disconnect();
    USER_SCROLL_EVENTS.forEach((name) => window.removeEventListener(name, stop));
  };

  const startTimer = setTimeout(() => {
    scroll();
    observer.observe(document.body);
    USER_SCROLL_EVENTS.forEach((name) => window.addEventListener(name, stop, { passive: true }));
  }, 100);
  let stopTimer = setTimeout(stop, SETTLE_MS);
  return stop;
}

export default function ScrollToHash() {
  const { pathname, hash, key } = useLocation();

  // 1. Handle Navigation & Initial Load
  useEffect(() => {
    const sectionId = hash ? hash.replace('#', '') : getLandingSection(pathname);
    if (!sectionId) {
      window.scrollTo(0, 0);
      return undefined;
    }
    const element = document.getElementById(sectionId);
    return element ? scrollToSection(element) : undefined;
  }, [pathname, hash, key]);

  // 2. Handle "Same Hash" Clicks (e.g. User at #foo, scrolls up, clicks #foo again)
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest('a');
      if (!target) return;

      // Use the browser's native property to get the full absolute URL for reliable comparison
      const linkUrl = new URL(target.href, window.location.href);
      const currentUrl = new URL(window.location.href);

      // Check if we are on the same page structure (Path + Search + Hash)
      if (
        linkUrl.pathname === currentUrl.pathname &&
        linkUrl.search === currentUrl.search &&
        linkUrl.hash === currentUrl.hash &&
        linkUrl.hash !== '' // Only apply to hash links
      ) {
        const element = document.getElementById(linkUrl.hash.replace('#', ''));
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        }
      }
    };

    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  return null;
}
