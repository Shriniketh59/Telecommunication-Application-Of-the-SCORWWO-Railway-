/**
 * Tiny scripts inlined in <head> (server-rendered) so saved preferences apply before first paint.
 * Kept in a plain module: values exported from 'use client' files cannot be used as strings on the server.
 */
export const THEME_KEY = 'rly-theme';
export const themeInitScript = `try{var t=localStorage.getItem('${THEME_KEY}');if(t&&t!=='classic')document.documentElement.dataset.theme=t}catch(e){}`;

