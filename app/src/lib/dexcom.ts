/**
 * App side of the Dexcom connection. Sign-in happens in a browser tab (Chrome Custom Tab) on Dexcom's
 * own page; the server function swaps the code for tokens and sends the tab back to the app through
 * the thousandevenings:// link, which closes the tab.
 */
import {Capacitor} from '@capacitor/core';
import {App} from '@capacitor/app';
import {Browser} from '@capacitor/browser';
import {supabase} from './supabase';

export type DexcomReturn = {result: 'connected' | 'cancelled' | 'error'; reason?: string};

async function call<T>(fn: string, body: object): Promise<T> {
  const {data, error} = await supabase.functions.invoke(fn, {body});
  if (error) {
    let message = error.message;
    try { message = (await (error as {context?: Response}).context?.json())?.error ?? message; } catch { /* not JSON */ }
    throw new Error(message);
  }
  return data as T;
}

export async function startDexcom(): Promise<void> {
  const {url} = await call<{url: string}>('dexcom-auth', {action: 'start'});
  if (Capacitor.isNativePlatform()) await Browser.open({url});
  else window.open(url, '_blank', 'noopener');
}
export const syncDexcom = () => call<{saved: number; from: string}>('dexcom-sync', {});
export const disconnectDexcom = () => call<{ok: boolean}>('dexcom-auth', {action: 'disconnect'});

/** Calls back when Dexcom's sign-in returns to the app. Returns an unsubscribe function. */
export function onDexcomReturn(cb: (r: DexcomReturn) => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  const handle = App.addListener('appUrlOpen', ({url}) => {
    if (!url.startsWith('thousandevenings://dexcom')) return;
    const q = new URL(url.replace('thousandevenings://', 'https://x/')).searchParams;
    Browser.close().catch(() => {});
    cb({result: (q.get('result') as DexcomReturn['result']) ?? 'error', reason: q.get('reason') ?? undefined});
  });
  return () => { handle.then(h => h.remove()); };
}
