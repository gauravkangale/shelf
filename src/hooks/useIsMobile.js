import { useMemo, useSyncExternalStore } from 'react';
import { createViewportStore } from '../utils/viewportStore';

/** True when the viewport matches the configured maximum width (default 768px). */
export function useIsMobile(breakpoint = 768) {
  const viewport = useMemo(() => createViewportStore(
    typeof window !== 'undefined' ? query => window.matchMedia(query) : null,
    breakpoint,
  ), [breakpoint]);
  return useSyncExternalStore(viewport.subscribe, viewport.getSnapshot, viewport.getServerSnapshot);
}
