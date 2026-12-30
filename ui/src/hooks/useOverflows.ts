import { useEffect, useState } from 'react';
import type { RefObject } from 'react';

/** WebKit rounds the two heights differently when the page is zoomed. */
const ROUNDING = 1;

/**
 * Whether an element has more in it than it can show at once. It watches the element and its
 * children, which have to stay the same ones.
 */
export const useOverflows = (ref: RefObject<HTMLElement | null>): boolean => {
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (element === null) {
      return;
    }
    const observer = new ResizeObserver(() =>
      setOverflows(element.scrollHeight > element.clientHeight + ROUNDING)
    );
    for (const watched of [element, ...element.children]) {
      observer.observe(watched);
    }
    return () => observer.disconnect();
  }, [ref]);

  return overflows;
};
