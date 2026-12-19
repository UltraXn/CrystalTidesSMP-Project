import { useRef, useEffect, useState, RefObject } from 'react';

interface IntersectionOptions extends IntersectionObserverInit {
  triggerOnce?: boolean;
}

export function useIntersectionObserver<T extends HTMLElement = HTMLElement>(
  options: IntersectionOptions = {},
): [RefObject<T | null>, boolean] {
  const elementRef = useRef<T>(null);
  const [isVisible, setIsVisible] = useState(false);
  const { triggerOnce, threshold = 0.1, root, rootMargin } = options;

  useEffect(() => {
    const currentElement = elementRef.current;
    if (!currentElement) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (triggerOnce) {
            observer.unobserve(entry.target);
          }
        } else if (!triggerOnce) {
          setIsVisible(false);
        }
      },
      {
        threshold,
        root,
        rootMargin,
      },
    );

    observer.observe(currentElement);

    return () => {
      observer.disconnect();
    };
  }, [triggerOnce, threshold, root, rootMargin]);

  return [elementRef, isVisible];
}
