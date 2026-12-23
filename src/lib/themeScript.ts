export const THEME_KEY = 'financas:theme';

/**
 * Runs in <head> before the first paint, so the page never flashes the wrong theme.
 * Keep it in sync with applyTheme in theme.ts.
 */
export const THEME_SCRIPT = `(function(){try{var m=window.matchMedia('(prefers-color-scheme: dark)');var set=function(){var q=localStorage.getItem('${THEME_KEY}')||'system';document.documentElement.dataset.theme=q==='system'?(m.matches?'dark':'light'):q;};set();m.addEventListener('change',set);}catch(e){document.documentElement.dataset.theme='light';}})();`;
