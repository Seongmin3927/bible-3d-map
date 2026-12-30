import { useCallback, useEffect, useMemo, useState } from 'react';

export function useFullscreen() {
  const fullscreenSupported = useMemo(() => {
    if (typeof document === 'undefined') return false;
    return (
      typeof document.documentElement.requestFullscreen === 'function' &&
      document.fullscreenEnabled !== false
    );
  }, []);

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleChange);
    return () => document.removeEventListener('fullscreenchange', handleChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!fullscreenSupported || typeof document === 'undefined') return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
      return;
    }
    const el = document.documentElement;
    const requestWithOptions = el.requestFullscreen({
      navigationUI: 'hide',
    } as FullscreenOptions);
    requestWithOptions?.catch?.(() => {
      el.requestFullscreen?.().catch(() => {});
    });
  }, [fullscreenSupported]);

  return { fullscreenSupported, isFullscreen, toggleFullscreen };
}
