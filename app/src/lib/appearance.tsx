/**
 * Appearance: which colour theme (Turquoise or Blue) and which look (match the phone, light or dark).
 * Kept on the device. The page's colour-scheme and the browser/status bar colour follow the choice.
 */
import {createContext, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import {Theme, resolveThemeTokens} from '@astryxdesign/core/theme';
import {Capacitor, SystemBars, SystemBarsStyle} from '@capacitor/core';
import {themes, defaultThemeSlug} from '../astryx-themes';

export type Colour = 'turquoise' | 'blue';
export type Look = 'system' | 'light' | 'dark';
export const COLOURS: {value: Colour; label: string}[] = [{value: 'turquoise', label: 'Turquoise'}, {value: 'blue', label: 'Blue'}];
export const LOOKS: {value: Look; label: string}[] = [{value: 'system', label: 'Auto'}, {value: 'light', label: 'Light'}, {value: 'dark', label: 'Dark'}];

type Appearance = {colour: Colour; look: Look; setColour: (c: Colour) => void; setLook: (l: Look) => void};
const Ctx = createContext<Appearance | null>(null);

const read = <T extends string>(k: string, ok: readonly T[], fallback: T): T => {
  try { const v = localStorage.getItem('te-' + k) as T | null; return v && ok.includes(v) ? v : fallback; } catch { return fallback; }
};
const write = (k: string, v: string) => { try { localStorage.setItem('te-' + k, v); } catch { /* private mode */ } };

function usePhoneDark() {
  const q = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
  const [dark, setDark] = useState(() => q?.matches ?? false);
  useEffect(() => {
    if (!q) return;
    const on = (e: MediaQueryListEvent) => setDark(e.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, [q]);
  return dark;
}

export function AppearanceProvider({children}: {children: ReactNode}) {
  const [colour, setC] = useState<Colour>(() => read('colour', ['turquoise', 'blue'] as const, defaultThemeSlug === 'blue' ? 'blue' : 'turquoise'));
  const [look, setL] = useState<Look>(() => read('look', ['system', 'light', 'dark'] as const, 'system'));
  const phoneDark = usePhoneDark();
  const mode = look === 'system' ? (phoneDark ? 'dark' : 'light') : look;
  const theme = themes[colour];

  useEffect(() => {
    const root = document.documentElement;
    root.style.colorScheme = mode;
    const body = resolveThemeTokens(theme, {mode})['--color-background-body'];
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
    if (body) meta.content = body;
    // Phone status bar icons: light on dark pages, dark on light pages.
    if (Capacitor.isNativePlatform()) SystemBars.setStyle({style: mode === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light}).catch(() => {});
  }, [theme, mode]);

  const value = useMemo<Appearance>(() => ({
    colour, look,
    setColour: c => { setC(c); write('colour', c); },
    setLook: l => { setL(l); write('look', l); },
  }), [colour, look]);

  return <Ctx.Provider value={value}><Theme theme={theme} mode={mode}>{children}</Theme></Ctx.Provider>;
}

export function useAppearance() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppearance needs AppearanceProvider');
  return v;
}
