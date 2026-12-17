// Effets globaux de l'écran de jeu : chrono et clavier (web).
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { tutoPrev } from '@/tutorial/engine';
import { tutoNextOrClose } from '@/tutorial/Tutorial';
import {
  closeModal, closeTuto, erase, escape, hint, input, moveSel, nameDismiss, tick, tickDaily, toggleNotes, togglePause,
  toggleTheme, undo, useStore
} from './store';

/** Chrono : +1 s par seconde (partie classique), recalcul depuis l'heure serveur (grille du jour). */
export function useGameClock() {
  useEffect(() => {
    const iv = setInterval(() => {
      // fenêtre ouverte (pseudo, réglages) : le chrono attend ; grille du jour exclue (chrono serveur)
      const s = useStore.getState(), G = s.G;
      if (G && !G.daily && !G.finished && !s.paused && !s.generating && !s.tutoOpen && AppState.currentState === 'active' && !s.modal) tick();
    }, 1000);
    const ivd = setInterval(tickDaily, 500);
    return () => { clearInterval(iv); clearInterval(ivd); };
  }, []);
}

/** Raccourcis clavier du site (web uniquement). */
export function useWebKeyboard() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState();
      const target = e.target as HTMLElement | null;
      const typing = !!target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT');
      if (s.tutoOpen) {
        // tutoriel : flèches / Entrée pour avancer, Échap pour quitter ; la partie ne reçoit rien
        const onBtn = !!target && (target.tagName === 'BUTTON' || target.getAttribute('role') === 'button');
        if (e.key === 'ArrowRight' || (!onBtn && (e.key === 'Enter' || e.key === ' '))) { e.preventDefault(); tutoNextOrClose(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); tutoPrev(); }
        else if (e.key === 'Escape') closeTuto();
        return;
      }
      if (s.modal) {
        if (e.key === 'Escape') { if (s.modal === 'name') nameDismiss(); else closeModal(); }
        return;
      }
      if (typing) {   // frappe dans le bloc-notes de cage : Échap rend la main à la grille
        if (e.key === 'Escape') { e.preventDefault(); target!.blur(); }
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
        return;
      }
      const code = e.code || '', m = code.match(/^(?:Digit|Numpad)([0-9])$/);
      if (m || /^[1-9]$/.test(e.key)) {
        const d = m ? +m[1] : +e.key;
        e.preventDefault();
        if (d === 0) erase(); else input(d);
        return;
      }
      switch (e.key) {
        case 'Backspace': case 'Delete': e.preventDefault(); erase(); return;
        case 'ArrowUp': case 'ArrowDown': case 'ArrowLeft': case 'ArrowRight': e.preventDefault(); moveSel(e.key); return;
      }
      const k = e.key.toLowerCase();
      if (k === 'n') toggleNotes();
      else if (k === 'h') hint();
      else if (k === 'p') togglePause();
      else if (k === 't') {
        const o = s.opts.theme;
        const dark = o === 'dark' || (o === 'auto' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
        toggleTheme(!!dark);
      }
      else if (k === 'u') undo();
      else if (k === 'escape') escape();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}
