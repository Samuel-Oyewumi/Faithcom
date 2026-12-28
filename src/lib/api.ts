import { Capacitor } from '@capacitor/core';

/** True inside the phone app, false in a browser. */
export const isApp = Capacitor.isNativePlatform();

const KEY = 'faithcom-server';

/** The phone app carries its own pages, so it has to be told where the voice server is. */
export const getServer = (): string => localStorage.getItem(KEY) ?? import.meta.env.VITE_SERVER_URL ?? '';

export function saveServer(address: string) {
  const clean = address.trim().replace(/\/+$/, '');
  localStorage.setItem(KEY, clean && !/^https?:\/\//.test(clean) ? `http://${clean}` : clean);
}

/** In a browser the server is wherever the page came from. */
export const apiUrl = (path: string) => (isApp ? getServer() + path : path);

/** A problem whose message is written for the listener. */
export class Problem extends Error {}

/** What to tell the listener: the exact problem when it is known. */
export const problemText = (e: unknown, otherwise: string) => (e instanceof Problem ? e.message : otherwise);

/** Ask the voice server for something. Whatever goes wrong becomes a Problem that says what to do. */
export async function askVoiceServer(path: string, init: RequestInit): Promise<any> {
  if (isApp && !getServer()) throw new Problem('This phone is not connected to the voice server yet. Open Settings, tap Voice server, and type its address.');
  if (!navigator.onLine) throw new Problem('You are offline. Connect to the internet and try again. Chapters you saved still play.');
  let res: Response;
  try {
    res = await fetch(apiUrl(path), init);
  } catch (e) {
    console.error(e);
    throw new Problem(isApp
      ? 'The voice server did not answer. Make sure the computer running it is on, and that your phone is on the same Wi-Fi. The address is in Settings, under Voice server.'
      : 'The voice server did not answer. Check your internet connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    console.error('Voice server:', res.status, data);
    if (res.status === 401) throw new Problem('The voice server has no Fish Audio key, so it cannot make your voice.');
    throw new Problem('Fish Audio could not make your voice just now. Wait a moment and try again.');
  }
  return data;
}
