import { useEffect, useRef } from 'react';

const EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];

export default function useIdleDetection({ enabled, idleMs = 300000, onIdle }) {
  const timeoutRef = useRef(null);

  useEffect(() => {
    if (!enabled) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      return undefined;
    }

    const restart = () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        onIdle();
      }, idleMs);
    };

    restart();

    EVENTS.forEach((eventName) => window.addEventListener(eventName, restart));

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      EVENTS.forEach((eventName) => window.removeEventListener(eventName, restart));
    };
  }, [enabled, idleMs, onIdle]);
}
