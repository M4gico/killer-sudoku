// Web : glisser à la souris depuis un bouton se termine par un clic sur ce bouton, qu'il faut avaler.
// (Sur mobile, le geste annule l'appui tout seul.)
import { useCallback, useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/** Renvoie la fonction à appeler quand le doigt (ou la souris) se lève après un glissement. */
export function useSwallowClick() {
  const released = useRef(0);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onClick = (e: MouseEvent) => { if (Date.now() - released.current < 80) { e.stopPropagation(); e.preventDefault(); } };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  return useCallback(() => { released.current = Date.now(); }, []);
}
