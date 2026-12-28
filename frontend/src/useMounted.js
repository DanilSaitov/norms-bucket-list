import { useEffect, useRef } from 'react';

// Whether the component is still on screen, for work that finishes after a request: someone may have left
// by the browser's back button meanwhile. Set in the effect, not the initial value, as StrictMode unmounts
// and mounts again in development.
export default function useMounted() {
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
}
