'use client';

import { useCallback, useEffect, useState } from 'react';
import { THEME_KEY as KEY } from './themeScript';

export type ThemePref = 'light' | 'dark' | 'system';

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

function applyTheme(pref: ThemePref) {
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

/** The viewer's theme choice (per device): light, dark or follow the system. */
export function useTheme(): [ThemePref, (p: ThemePref) => void, 'light' | 'dark'] {
  const [pref, setPrefState] = useState<ThemePref>('system');
  const [resolved, setResolved] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    setPrefState(readPref());
    const sync = () => setResolved(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const setPref = useCallback((p: ThemePref) => {
    try {
      localStorage.setItem(KEY, p);
    } catch {
      // Private mode: still switch for this visit.
    }
    setPrefState(p);
    applyTheme(p);
  }, []);

  return [pref, setPref, resolved];
}
