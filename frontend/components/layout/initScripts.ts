/**
 * Tiny scripts inlined in <head> (server-rendered) so saved preferences apply before first paint.
 * Kept in a plain module: values exported from 'use client' files cannot be used as strings on the server.
 */
export const THEME_KEY = 'rly-theme';
export const A11Y_KEY = 'rly-a11y';

// Tailwind classes applied to <html> for text size. Listed literally so Tailwind generates them.
export const SIZE_CLASSES = { sm: 'text-[93.75%]', md: '', lg: 'text-[112.5%]', xl: 'text-[125%]' } as const;
export const CONTRAST_CLASS = 'contrast-125';

export const themeInitScript = `try{var t=localStorage.getItem('${THEME_KEY}');if(t&&t!=='classic')document.documentElement.dataset.theme=t}catch(e){}`;

export const a11yInitScript = `try{var a=JSON.parse(localStorage.getItem('${A11Y_KEY}')||'{}');var m=${JSON.stringify(
  SIZE_CLASSES,
)};var c=document.documentElement.classList;if(m[a.size])c.add(m[a.size]);if(a.contrast)c.add('${CONTRAST_CLASS}')}catch(e){}`;
