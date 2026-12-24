// A media query is an external browser store, not React state.
export function createViewportStore(matchMedia, breakpoint = 768) {
  const query = `(max-width: ${breakpoint}px)`;
  const getSnapshot = () => matchMedia ? matchMedia(query).matches : false;
  const subscribe = (onChange) => {
    if (!matchMedia) return () => {};
    const listener = matchMedia(query);
    if (listener.addEventListener) {
      listener.addEventListener('change', onChange);
      return () => listener.removeEventListener('change', onChange);
    }
    listener.addListener(onChange);
    return () => listener.removeListener(onChange);
  };
  return { getSnapshot, subscribe, getServerSnapshot: () => false };
}
