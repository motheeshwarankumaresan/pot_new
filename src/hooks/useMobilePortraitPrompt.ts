import { useCallback, useEffect, useState } from 'react';
import { shouldShowRotatePrompt } from '../utils/roomLogic';

export function useMobilePortraitPrompt() {
  const [isMobilePortrait, setIsMobilePortrait] = useState(() =>
    typeof window !== 'undefined'
      ? shouldShowRotatePrompt(window.innerWidth, window.innerHeight)
      : false
  );
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const update = () => {
      const portrait = shouldShowRotatePrompt(
        window.innerWidth,
        window.innerHeight
      );
      setIsMobilePortrait(portrait);
      if (!portrait) {
        setDismissed(false);
      }
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const dismiss = useCallback(() => {
    setDismissed(true);
  }, []);

  return {
    showRotatePrompt: isMobilePortrait && !dismissed,
    dismissRotatePrompt: dismiss,
  };
}
