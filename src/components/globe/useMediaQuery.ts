// Whether a CSS media query matches, kept up to date while the page is open:
// the visitor can turn "reduce motion" on in their system settings at any time.
//
// useSyncExternalStore is React's hook for reading a value that lives outside
// React (here, the browser's media query list): `subscribe` tells React when
// the value changes, `getSnapshot` reads it. React then re-renders with the
// new value. https://react.dev/reference/react/useSyncExternalStore
import { useCallback, useSyncExternalStore } from 'react';

export function useMediaQuery(query: string): boolean {
  // useCallback: a new subscribe function at each render would make React
  // unsubscribe and subscribe again every time.
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
